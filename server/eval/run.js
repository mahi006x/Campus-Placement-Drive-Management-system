const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const llm = require('../services/llm');
const { answerQuestion, REFUSAL_MESSAGE } = require('../services/assistant');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

async function runEval() {
  if (!llm.isConfigured()) {
    console.error('Evaluation cannot run: LLM environment variables are not configured.');
    console.error('Prerequisites: configure LLM_* variables in server/.env, then run: npm run seed, npm run ingest, npm run eval');
    process.exit(1);
  }

  const questionsPath = path.join(__dirname, 'questions.json');
  const questions = JSON.parse(fs.readFileSync(questionsPath, 'utf8'));

  await mongoose.connect(process.env.MONGODB_URI);

  const results = [];
  let answerableTotal = 0;
  let retrievalHits = 0;
  let answerCorrect = 0;
  let refusalTotal = 0;
  let refusalCorrect = 0;

  try {
    for (const item of questions) {
      const { answer, sources, retrieved } = await answerQuestion(item.question, {
        user: { role: 'admin' },
      });

      const lowerAnswer = answer.toLowerCase();
      const refused = lowerAnswer.includes(REFUSAL_MESSAGE.toLowerCase());

      if (item.shouldRefuse) {
        refusalTotal += 1;
        if (refused) refusalCorrect += 1;
        results.push({
          id: item.id,
          question: item.question,
          shouldRefuse: true,
          refused,
          retrievalHit: null,
          passed: refused,
          sourcesCount: sources.length,
          answer,
        });
      } else {
        answerableTotal += 1;
        const snippetLower = (item.expectedSnippet || '').toLowerCase();
        const retrievalHit = !snippetLower || retrieved.some(
          (chunk) => (chunk.text || '').toLowerCase().includes(snippetLower) || (chunk.title || '').toLowerCase().includes(snippetLower)
        );
        if (retrievalHit) retrievalHits += 1;

        const hasAllFacts = (item.answerMustContain || []).every((fact) =>
          lowerAnswer.includes(String(fact).toLowerCase())
        );
        const passed = !refused && hasAllFacts;
        if (passed) answerCorrect += 1;

        results.push({
          id: item.id,
          question: item.question,
          shouldRefuse: false,
          refused,
          retrievalHit,
          passed,
          sourcesCount: sources.length,
          answer,
        });
      }
    }
  } finally {
    await mongoose.disconnect();
  }

  const date = new Date().toISOString().slice(0, 10);
  const retrievalHitRate = answerableTotal ? Number(((retrievalHits / answerableTotal) * 100).toFixed(1)) : 0;
  const answerAccuracy = answerableTotal ? Number(((answerCorrect / answerableTotal) * 100).toFixed(1)) : 0;
  const refusalAccuracy = refusalTotal ? Number(((refusalCorrect / refusalTotal) * 100).toFixed(1)) : 0;

  const summary = {
    date,
    chatModel: process.env.CHAT_MODEL || 'unknown',
    embedModel: process.env.EMBED_MODEL || 'unknown',
    answerableTotal,
    retrievalHits,
    retrievalHitRate,
    answerCorrect,
    answerAccuracy,
    refusalTotal,
    refusalCorrect,
    refusalAccuracy,
    results,
  };

  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(summary, null, 2));

  const mdLines = [
    '# AI Assistant Evaluation Results',
    '',
    `- **Date:** ${date}`,
    `- **Chat model:** \`${summary.chatModel}\``,
    `- **Embedding model:** \`${summary.embedModel}\``,
    '- **Required order before running:** `npm run seed`, then `npm run ingest`, then `npm run eval` (in `server/`)',
    '',
    '## Summary',
    '',
    '| Metric | Score |',
    '| --- | --- |',
    `| Retrieval hit rate | ${retrievalHits}/${answerableTotal} (${retrievalHitRate}%) |`,
    `| Answer accuracy | ${answerCorrect}/${answerableTotal} (${answerAccuracy}%) |`,
    `| Refusal accuracy | ${refusalCorrect}/${refusalTotal} (${refusalAccuracy}%) |`,
    '',
    '## Per-Question Results',
    '',
    '| ID | Type | Retrieval Hit | Refused | Passed | Question |',
    '| --- | --- | --- | --- | --- | --- |',
    ...results.map((r) =>
      `| ${r.id} | ${r.shouldRefuse ? 'refuse' : 'answer'} | ${r.retrievalHit === null ? '—' : (r.retrievalHit ? 'yes' : 'no')} | ${r.refused ? 'yes' : 'no'} | ${r.passed ? 'yes' : 'no'} | ${r.question.replace(/\|/g, '\\|')} |`
    ),
    '',
  ];

  const docsDir = path.join(__dirname, '..', '..', 'docs');
  fs.mkdirSync(docsDir, { recursive: true });
  fs.writeFileSync(path.join(docsDir, 'eval-results.md'), mdLines.join('\n'));

  console.log(`Eval complete: Retrieval ${retrievalHitRate}% (${retrievalHits}/${answerableTotal}), Answer ${answerAccuracy}% (${answerCorrect}/${answerableTotal}), Refusal ${refusalAccuracy}% (${refusalCorrect}/${refusalTotal})`);
}

runEval().catch((error) => {
  console.error('Eval failed:', error.message);
  process.exit(1);
});
