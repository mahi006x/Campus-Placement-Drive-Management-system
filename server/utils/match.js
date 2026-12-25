const { normalizeSkills, expandSkillVariants } = require('./skills');

// Weighting constants for hybrid skill + semantic scoring.
// Skill overlap carries more weight (60%) because explicit required technologies
// are concrete, explainable hiring criteria; semantic similarity (40%) captures
// adjacent experience, project context, and phrasing variations.
const SKILL_OVERLAP_WEIGHT = 0.6;
const SEMANTIC_WEIGHT = 0.4;

// Heuristic cosine-similarity rescaling constants for embedding-based scoring.
// A plain (cos + 1) / 2 mapping makes unrelated texts score ~0.40+; typical
// embedding models cluster unrelated pairs around <= 0.35 and strongly related
// resume/drive pairs around >= 0.80.
const COSINE_FLOOR = 0.35;
const COSINE_CEILING = 0.80;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Compute raw cosine similarity between two equal-length numeric vectors.
 * Returns null if vectors are missing, empty, or mismatched.
 * @param {number[]} vecA
 * @param {number[]} vecB
 * @returns {number|null}
 */
function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB)) return null;
  if (vecA.length === 0 || vecA.length !== vecB.length) return null;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i += 1) {
    const a = vecA[i];
    const b = vecB[i];
    if (typeof a !== 'number' || typeof b !== 'number') return null;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  if (normA === 0 || normB === 0) return null;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Rescale raw cosine similarity into [0, 1] using heuristic floor/ceiling constants.
 * @param {number|null} rawCosine
 * @returns {number|null}
 */
function scaleCosineSimilarity(rawCosine) {
  if (typeof rawCosine !== 'number' || Number.isNaN(rawCosine)) return null;
  return clamp((rawCosine - COSINE_FLOOR) / (COSINE_CEILING - COSINE_FLOOR), 0, 1);
}

/**
 * Compute hybrid resume-to-drive match score purely in code (no LLM calls).
 * @param {string[]} studentSkills
 * @param {number[]|null} studentEmbedding
 * @param {Object} drive
 * @param {number[]|null} driveEmbedding
 * @returns {{ matchPercent: number, matchedSkills: string[], missingSkills: string[], confidence: 'high'|'medium'|'low' }}
 */
function computeMatch(studentSkills, studentEmbedding, drive, driveEmbedding) {
  const normStudentSkills = normalizeSkills(studentSkills || []);
  const studentSet = new Set();
  for (const rawSkill of studentSkills || []) {
    for (const variant of expandSkillVariants(rawSkill)) {
      studentSet.add(variant);
    }
  }
  for (const skill of normStudentSkills) {
    studentSet.add(skill);
  }
  const normRequiredSkills = normalizeSkills((drive && drive.requiredSkills) || [], 15);

  const matchedSkills = [];
  const missingSkills = [];

  for (const skill of normRequiredSkills) {
    const isMatched = expandSkillVariants(skill).some((variant) => studentSet.has(variant));
    if (isMatched) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const rawCos = cosineSimilarity(studentEmbedding, driveEmbedding);
  const similarity = scaleCosineSimilarity(rawCos);
  const hasRequiredSkills = normRequiredSkills.length > 0;
  const hasSimilarity = similarity !== null;

  let score = 0;
  let confidence = 'low';

  if (hasRequiredSkills) {
    const overlap = matchedSkills.length / normRequiredSkills.length;
    if (hasSimilarity) {
      score = SKILL_OVERLAP_WEIGHT * overlap + SEMANTIC_WEIGHT * similarity;
      confidence = 'high';
    } else {
      score = overlap;
      confidence = 'medium';
    }
  } else {
    // No required skills defined on drive: rely strictly on semantic similarity
    score = hasSimilarity ? similarity : 0;
    confidence = 'low';
  }

  const matchPercent = clamp(Math.round(score * 100), 0, 100);

  return {
    matchPercent,
    matchedSkills,
    missingSkills,
    confidence,
  };
}

module.exports = {
  SKILL_OVERLAP_WEIGHT,
  SEMANTIC_WEIGHT,
  COSINE_FLOOR,
  COSINE_CEILING,
  cosineSimilarity,
  scaleCosineSimilarity,
  computeMatch,
};
