const fs = require('fs');
const { extractPdfText } = require('../services/ingest');

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error('Usage: node scripts/testResumeParse.js <path-to-pdf>');
    process.exit(1);
  }

  const buffer = fs.readFileSync(filePath);
  const text = await extractPdfText(buffer);
  console.log(`Characters: ${text.length}`);
  console.log(text.slice(0, 200));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('PDF parse error:', error.message);
    process.exit(1);
  });
