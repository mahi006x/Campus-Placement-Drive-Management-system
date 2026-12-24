const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const Drive = require('../models/Drive');
const { parseMongoHosts } = require('./seed');
const { normalizeSkills } = require('../utils/skills');

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const REQUIRED_SKILLS_BY_COMPANY = {
  Google: ['data structures & algorithms', 'system design', 'python', 'java', 'c++'],
  'TCS Ninja': ['java', 'sql', 'python', 'html', 'css'],
  Infosys: ['node', 'java', 'sql', 'rest apis', 'data structures & algorithms'],
  'Wipro Turbo': ['react', 'node', 'mongodb', 'sql', 'aws'],
  Capgemini: ['sql', 'java', 'python', 'communication', 'git'],
  'Cognizant GenC Elevate': ['javascript', 'react', 'node', 'sql', 'git'],
};

function assertSafeToBackfill(uri, allowBackfill = process.env.ALLOW_BACKFILL) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set.');
  }
  if (allowBackfill === 'true') {
    return;
  }

  const isSrv = uri.trim().toLowerCase().startsWith('mongodb+srv://');
  const hosts = parseMongoHosts(uri);
  if (isSrv || !hosts || hosts.some((host) => !LOCAL_HOSTS.has(host))) {
    throw new Error(
      'Refusing to backfill a non-local MongoDB database without ALLOW_BACKFILL=true.'
    );
  }
}

function sameSkills(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

async function backfillSkills(uri = process.env.MONGODB_URI) {
  assertSafeToBackfill(uri);

  let openedConnection = false;
  try {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(uri);
      openedConnection = true;
    }

    const updated = [];
    const unchanged = [];
    const missing = [];

    for (const [companyName, rawSkills] of Object.entries(REQUIRED_SKILLS_BY_COMPANY)) {
      const normalized = normalizeSkills(rawSkills, 15);
      const drive = await Drive.findOne({ companyName });

      if (!drive) {
        missing.push(companyName);
        continue;
      }

      if (sameSkills(drive.requiredSkills || [], normalized)) {
        unchanged.push(companyName);
        continue;
      }

      drive.requiredSkills = normalized;
      await drive.save();
      updated.push(companyName);
    }

    console.log(`Backfill complete. Updated (${updated.length}): ${updated.join(', ') || 'none'}`);
    console.log(`Unchanged (${unchanged.length}): ${unchanged.join(', ') || 'none'}`);
    if (missing.length > 0) {
      console.log(`Not found (${missing.length}): ${missing.join(', ')}`);
    }

    return { updated, unchanged, missing };
  } finally {
    if (openedConnection && mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

module.exports = { REQUIRED_SKILLS_BY_COMPANY, assertSafeToBackfill, backfillSkills };

if (require.main === module) {
  dotenv.config({ path: path.join(__dirname, '..', '.env') });
  backfillSkills()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Backfill failed:', error.message);
      process.exit(1);
    });
}
