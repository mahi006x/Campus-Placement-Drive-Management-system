const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const llm = require('./llm');
const { chunkText } = require('./chunker');

function formatDate(value) {
  if (!value) return 'Not specified';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not specified';
  return date.toISOString().slice(0, 10);
}

/**
 * Extract plain text from a PDF buffer using pdf-parse v2.x.
 * @param {Buffer|Uint8Array} buffer
 * @returns {Promise<string>}
 */
async function extractPdfText(buffer) {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return (result && typeof result.text === 'string' ? result.text : '').trim();
  } finally {
    await parser.destroy();
  }
}

/**
 * Build deterministic text from explicit Drive fields only.
 * Excludes seatsAvailable, createdBy, _id, and timestamps.
 * @param {Object} drive
 * @returns {string}
 */
function driveToText(drive) {
  const branches = Array.isArray(drive.eligibleBranches)
    ? drive.eligibleBranches.join(', ')
    : '';

  const lines = [
    `Company: ${drive.companyName}`,
    `Role: ${drive.role}`,
    `Package: ${drive.packageLPA} LPA`,
    `Eligible Branches: ${branches}`,
    `Minimum CGPA: ${drive.minCGPA}`,
    `Maximum Backlogs Allowed: ${drive.maxBacklogs}`,
    `Drive Date: ${formatDate(drive.driveDate)}`,
    `Description: ${drive.description || ''}`,
  ];

  if (Array.isArray(drive.requiredSkills) && drive.requiredSkills.length > 0) {
    lines.push(`Required Skills: ${drive.requiredSkills.join(', ')}`);
  }

  return lines.join('\n').trim();
}

/**
 * Sync a single Drive document into knowledge_chunks.
 * Skips cleanly when LLM env vars are not configured.
 * @param {Object} drive
 * @returns {Promise<number>} Number of chunks indexed
 */
async function syncDrive(drive) {
  if (!drive || !drive._id) return 0;
  if (!llm.isConfigured()) return 0;

  const sourceId = String(drive._id);
  const title = `${drive.companyName} - ${drive.role}`;
  const fullText = driveToText(drive);
  const pieces = chunkText(fullText);

  if (pieces.length === 0) {
    await removeDrive(sourceId);
    return 0;
  }

  const embeddings = await llm.embedMany(pieces);
  await KnowledgeChunk.deleteMany({ sourceType: 'drive', sourceId });

  const docs = pieces.map((text, index) => ({
    sourceType: 'drive',
    sourceId,
    title,
    text,
    embedding: embeddings[index],
    metadata: {
      companyName: drive.companyName,
      role: drive.role,
      chunkIndex: index,
    },
  }));

  await KnowledgeChunk.insertMany(docs);
  return docs.length;
}

/**
 * Remove all knowledge chunks for a deleted Drive document.
 * @param {string|Object} driveId
 * @returns {Promise<number>}
 */
async function removeDrive(driveId) {
  if (!driveId) return 0;
  const result = await KnowledgeChunk.deleteMany({
    sourceType: 'drive',
    sourceId: String(driveId),
  });
  return result.deletedCount || 0;
}

/**
 * Read, chunk, embed, and store a policy file (.md, .txt, or .pdf).
 * @param {string} filePath
 * @returns {Promise<number>} Number of chunks indexed
 */
async function ingestPolicyFile(filePath) {
  if (!llm.isConfigured()) {
    throw new Error('LLM environment variables are not configured');
  }

  const ext = path.extname(filePath).toLowerCase();
  const baseName = path.basename(filePath);
  let rawText = '';

  if (ext === '.pdf') {
    const buffer = fs.readFileSync(filePath);
    rawText = await extractPdfText(buffer);
  } else if (ext === '.md' || ext === '.txt') {
    rawText = fs.readFileSync(filePath, 'utf8');
  } else {
    return 0;
  }

  const pieces = chunkText(rawText);
  if (pieces.length === 0) {
    return 0;
  }

  const embeddings = await llm.embedMany(pieces);
  await KnowledgeChunk.deleteMany({ sourceType: 'policy', sourceId: baseName });

  const docs = pieces.map((text, index) => ({
    sourceType: 'policy',
    sourceId: baseName,
    title: `Policy: ${baseName}`,
    text,
    embedding: embeddings[index],
    metadata: {
      fileName: baseName,
      chunkIndex: index,
    },
  }));

  await KnowledgeChunk.insertMany(docs);
  return docs.length;
}

module.exports = {
  extractPdfText,
  driveToText,
  syncDrive,
  removeDrive,
  ingestPolicyFile,
};
