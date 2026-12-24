const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const { DEFAULT_INDEX_NAME } = require('../services/retrieve');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

function buildIndexDefinition(indexName, numDimensions) {
  return {
    name: indexName,
    type: 'vectorSearch',
    definition: {
      fields: [
        {
          type: 'vector',
          path: 'embedding',
          numDimensions,
          similarity: 'cosine',
        },
        {
          type: 'filter',
          path: 'sourceType',
        },
      ],
    },
  };
}

function printManualInstructions(indexDef) {
  console.log('\nManual MongoDB Atlas Vector Search setup:');
  console.log('1. Open your Atlas cluster -> Atlas Search -> Create Search Index.');
  console.log('2. Choose "JSON Editor" under Vector Search.');
  console.log('3. Select database from MONGODB_URI and collection "knowledge_chunks".');
  console.log(`4. Index name: "${indexDef.name}"`);
  console.log('5. Paste this definition JSON:\n');
  console.log(JSON.stringify(indexDef.definition, null, 2));
}

async function main() {
  const indexName = (process.env.VECTOR_INDEX_NAME || DEFAULT_INDEX_NAME).trim();
  const numDimensions = Number(process.env.EMBED_DIMENSIONS || 1536);

  if (!Number.isInteger(numDimensions) || numDimensions <= 0) {
    console.error('EMBED_DIMENSIONS must be a positive integer.');
    process.exit(1);
  }

  const indexDef = buildIndexDefinition(indexName, numDimensions);

  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set.');
    printManualInstructions(indexDef);
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  try {
    const collection = KnowledgeChunk.collection;

    // Ensure collection exists before creating a search index
    const existingCollections = await mongoose.connection.db
      .listCollections({ name: collection.collectionName })
      .toArray();
    if (existingCollections.length === 0) {
      await mongoose.connection.db.createCollection(collection.collectionName);
    }

    const existingIndexes = await collection.listSearchIndexes(indexName).toArray();
    if (existingIndexes.length > 0) {
      console.log(`Vector search index "${indexName}" already exists.`);
      return;
    }

    await collection.createSearchIndex(indexDef);
    console.log(`Created vector search index "${indexName}" (${numDimensions} dimensions, cosine).`);
  } catch (error) {
    console.error('Automatic vector index creation failed:', error.message);
    printManualInstructions(indexDef);
  } finally {
    await mongoose.disconnect();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('create-index error:', error.message);
    process.exit(1);
  });
