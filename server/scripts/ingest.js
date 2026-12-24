const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const Drive = require('../models/Drive');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const llm = require('../services/llm');
const { syncDrive, ingestPolicyFile } = require('../services/ingest');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

async function main() {
  if (!llm.isConfigured()) {
    console.error('Ingest aborted: LLM environment variables are not configured.');
    console.error('Set LLM_BASE_URL, LLM_API_KEY, EMBED_MODEL, and CHAT_MODEL in server/.env.');
    process.exit(1);
  }

  if (!process.env.MONGODB_URI) {
    console.error('Ingest aborted: MONGODB_URI is not set.');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  try {
    console.log('Purging existing drive chunks...');
    const purged = await KnowledgeChunk.deleteMany({ sourceType: 'drive' });
    console.log(`Purged ${purged.deletedCount || 0} old drive chunk(s).`);

    const drives = await Drive.find({});
    let driveChunks = 0;
    for (const drive of drives) {
      driveChunks += await syncDrive(drive);
    }
    console.log(`Indexed ${drives.length} drive(s) into ${driveChunks} chunk(s).`);

    const knowledgeDir = path.join(__dirname, '..', 'knowledge');
    let policyFiles = 0;
    let policyChunks = 0;

    if (fs.existsSync(knowledgeDir)) {
      const files = fs.readdirSync(knowledgeDir).filter((file) => {
        const ext = path.extname(file).toLowerCase();
        return ext === '.md' || ext === '.txt' || ext === '.pdf';
      });

      for (const file of files) {
        const count = await ingestPolicyFile(path.join(knowledgeDir, file));
        policyFiles += 1;
        policyChunks += count;
      }
    }

    console.log(`Indexed ${policyFiles} policy file(s) into ${policyChunks} chunk(s).`);
  } finally {
    await mongoose.disconnect();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Ingest failed:', error.message);
    process.exit(1);
  });
