const Drive = require('../models/Drive');
const llm = require('./llm');
const { retrieveChunks } = require('./retrieve');
const eligibilityClient = require('./eligibilityClient');

const REFUSAL_MESSAGE = "I don't have that information in the placement data I can see. Please contact your placement coordinator.";

function formatDate(value) {
  if (!value) return 'Not specified';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not specified';
  return date.toISOString().slice(0, 10);
}

/**
 * Answer a placement question using RAG with live drive facts and caller-only eligibility.
 * @param {string} question
 * @param {{ user?: Object }} [options]
 * @returns {Promise<{ answer: string, sources: Array, retrieved: Array }>}
 */
async function answerQuestion(question, { user } = {}) {
  const minScore = Number(process.env.MIN_SCORE ?? 0.55);
  const topK = Number(process.env.TOP_K ?? 5);

  const queryEmbedding = await llm.embed(question);
  const rawChunks = await retrieveChunks(queryEmbedding, { topK });

  const relevantChunks = rawChunks.filter((chunk) => (chunk.score || 0) >= minScore);
  if (relevantChunks.length === 0) {
    return {
      answer: REFUSAL_MESSAGE,
      sources: [],
      retrieved: [],
    };
  }

  // Load live Drive documents for retrieved drive chunks in one query
  const driveIds = [
    ...new Set(
      relevantChunks
        .filter((chunk) => chunk.sourceType === 'drive' && chunk.sourceId)
        .map((chunk) => String(chunk.sourceId))
    ),
  ];

  const driveMap = new Map();
  if (driveIds.length > 0) {
    const drives = await Drive.find({ _id: { $in: driveIds } });
    for (const drive of drives) {
      driveMap.set(String(drive._id), drive);
    }
  }

  // Build enriched passages, silently dropping chunks whose drive no longer exists
  const enrichedChunks = [];
  for (const chunk of relevantChunks) {
    if (chunk.sourceType === 'drive') {
      const drive = driveMap.get(String(chunk.sourceId));
      if (!drive) {
        continue;
      }

      const liveLines = [
        chunk.text,
        `Seats currently available: ${drive.seatsAvailable}`,
        `Drive date (live): ${formatDate(drive.driveDate)}`,
      ];

      if (user && user.role === 'student') {
        const result = await eligibilityClient.checkEligibility(user, drive, {
          studentId: user._id ? String(user._id) : undefined,
          driveId: drive._id ? String(drive._id) : undefined,
        });
        if (result.eligible) {
          liveLines.push("The asking student's eligibility for this drive: eligible");
        } else {
          liveLines.push(`The asking student's eligibility for this drive: not eligible because ${result.reason}`);
        }
      }

      enrichedChunks.push({
        ...chunk,
        enrichedText: liveLines.join('\n'),
      });
    } else {
      enrichedChunks.push({
        ...chunk,
        enrichedText: chunk.text,
      });
    }
  }

  if (enrichedChunks.length === 0) {
    return {
      answer: REFUSAL_MESSAGE,
      sources: [],
      retrieved: [],
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const numberedPassages = enrichedChunks
    .map((chunk, index) => `[${index + 1}] (${chunk.title})\n${chunk.enrichedText}`)
    .join('\n\n');

  const systemPrompt = [
    'You are the Campus Placement Assistant.',
    `Today's date is ${today}.`,
    'Answer ONLY using the numbered passages provided below.',
    'Cite the passages you use inline as [1], [2], etc.',
    'Keep answers concise: 1 to 4 sentences, or a short bullet list when listing multiple items.',
    `If the answer is not directly supported by the passages, respond with this exact sentence and nothing else: "${REFUSAL_MESSAGE}"`,
    'Never calculate or guess student eligibility yourself; rely only on the eligibility line provided in a passage for the asking student.',
    'Never claim knowledge of other students, private records, or facts outside the passages.',
  ].join(' ');

  const answer = await llm.chat([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Passages:\n\n${numberedPassages}\n\nQuestion: ${question}` },
  ]);

  const allSources = enrichedChunks.map((chunk, index) => ({
    id: index + 1,
    title: chunk.title,
    sourceType: chunk.sourceType,
    sourceId: chunk.sourceId,
    score: Number((chunk.score || 0).toFixed(4)),
  }));

  const isRefusal = answer.toLowerCase().includes(REFUSAL_MESSAGE.toLowerCase());
  const citedIds = new Set();
  if (!isRefusal) {
    const matches = answer.matchAll(/\[(\d+)\]/g);
    for (const match of matches) {
      citedIds.add(Number(match[1]));
    }
  }
  const sources = isRefusal ? [] : allSources.filter((src) => citedIds.has(src.id));

  return {
    answer,
    sources,
    retrieved: enrichedChunks.map((chunk) => ({
      id: chunk.id,
      title: chunk.title,
      sourceType: chunk.sourceType,
      sourceId: chunk.sourceId,
      score: chunk.score,
      text: chunk.enrichedText,
    })),
  };
}

module.exports = {
  REFUSAL_MESSAGE,
  answerQuestion,
};
