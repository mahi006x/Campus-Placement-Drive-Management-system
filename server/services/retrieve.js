const KnowledgeChunk = require('../models/KnowledgeChunk');

const DEFAULT_INDEX_NAME = 'chunk_vector_index';
const DEFAULT_NUM_CANDIDATES = 100;

/**
 * Retrieve top-matching knowledge chunks via MongoDB Atlas Vector Search.
 * @param {number[]} queryVector
 * @param {{ topK?: number, sourceType?: 'drive'|'policy' }} [options]
 * @returns {Promise<Array<{id: string, sourceType: string, sourceId: string, title: string, text: string, metadata: Object, score: number}>>}
 */
async function retrieveChunks(queryVector, { topK, sourceType } = {}) {
  const indexName = (process.env.VECTOR_INDEX_NAME || DEFAULT_INDEX_NAME).trim();
  const limit = Number(topK || process.env.TOP_K || 5);

  const vectorSearchStage = {
    index: indexName,
    path: 'embedding',
    queryVector,
    numCandidates: Math.max(DEFAULT_NUM_CANDIDATES, limit * 10),
    limit,
  };

  if (sourceType === 'drive' || sourceType === 'policy') {
    vectorSearchStage.filter = { sourceType };
  }

  const results = await KnowledgeChunk.aggregate([
    { $vectorSearch: vectorSearchStage },
    {
      $project: {
        _id: 1,
        sourceType: 1,
        sourceId: 1,
        title: 1,
        text: 1,
        metadata: 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ]);

  return results.map((doc) => ({
    id: String(doc._id),
    sourceType: doc.sourceType,
    sourceId: doc.sourceId,
    title: doc.title,
    text: doc.text,
    metadata: doc.metadata || {},
    score: typeof doc.score === 'number' ? doc.score : 0,
  }));
}

module.exports = {
  DEFAULT_INDEX_NAME,
  retrieveChunks,
};
