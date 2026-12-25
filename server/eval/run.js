const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const llm = require('../services/llm');
const { answerQuestion, REFUSAL_MESSAGE } = require('../services/assistant');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const DEFAULT_EVAL_DELAY_MS = 4000;
const DEFAULT_EVAL_INIT_DELAY_MS = 15000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runEval() {
  if (!llm.isConfigured()) {
    console.error('Evaluation cannot run: LLM environment variables are not configured.');
    console.error('Prerequisites: configure LLM_* variables in server/.env, then run: npm run seed, npm run ingest, npm run eval');
    process.exit(1);
  }

  const rawDelay = process.env.EVAL_DELAY_MS;
  const parsedDelay = rawDelay !== undefined && rawDelay !== '' ? Number(rawDelay) : DEFAULT_EVAL_DELAY_MS;
  const evalDelayMs = Number.isFinite(parsedDelay) && parsedDelay >= 0 ? parsedDelay : DEFAULT_EVAL_DELAY_MS;

  const rawInitDelay = process.env.EVAL_INIT_DELAY_MS;
  const parsedInitDelay = rawInitDelay !== undefined && rawInitDelay !== '' ? Number(rawInitDelay) : DEFAULT_EVAL_INIT_DELAY_MS;
  const evalInitDelayMs = Number.isFinite(parsedInitDelay) && parsedInitDelay >= 0 ? parsedInitDelay : DEFAULT_EVAL_INIT_DELAY_MS;

  const questionsPath = path.join(__dirname, 'questions.json');
  const questions = JSON.parse(fs.readFileSync(questionsPath, 'utf8'));

  await mongoose.connect(process.env.MONGODB_URI);

  const results = [];
  let answerableTotal = 0;
  let retrievalHits = 0;
  let answerCorrect = 0;
  let refusalTotal = 0;
  let refusalCorrect = 0;
  let errorCount = 0;

  try {
    if (evalInitDelayMs > 0) {
      console.log(`Waiting ${evalInitDelayMs}ms for vector index sync before first question...`);
      await sleep(evalInitDelayMs);
    }

    for (let i = 0; i < questions.length; i += 1) {
      const item = questions[i];

      if (i > 0 && evalDelayMs > 0) {
        await sleep(evalDelayMs);
      }

      if (item.shouldRefuse) {
        refusalTotal += 1;
      } else {
        answerableTotal += 1;
      }

      try {
        const { answer, sources, retrieved } = await answerQuestion(item.question, {
          user: { role: 'admin' },
        });

        const lowerAnswer = answer.toLowerCase();
        const refused = lowerAnswer.includes(REFUSAL_MESSAGE.toLowerCase());

        if (item.shouldRefuse) {
          if (refused) refusalCorrect += 1;
          results.push({
            id: item.id,
            question: item.question,
            shouldRefuse: true,
            refused,
            retrievalHit: null,
            status: refused ? 'PASS' : 'FAIL',
            passed: refused,
            sourcesCount: sources.length,
            answer,
          });
        } else {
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
            status: passed ? 'PASS' : 'FAIL',
            passed,
            sourcesCount: sources.length,
            answer,
          });
        }
      } catch (error) {
        errorCount += 1;
        console.error(`Eval question ${item.id} error:`, error.message);
        results.push({
          id: item.id,
          question: item.question,
          shouldRefuse: Boolean(item.shouldRefuse),
          refused: false,
          retrievalHit: item.shouldRefuse ? null : false,
          status: 'ERROR',
          passed: false,
          error: error.message,
          sourcesCount: 0,
          answer: '',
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
    evalDelayMs,
    evalInitDelayMs,
    answerableTotal,
    retrievalHits,
    retrievalHitRate,
    answerCorrect,
    answerAccuracy,
    refusalTotal,
    refusalCorrect,
    refusalAccuracy,
    errorCount,
    results,
  };

  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(summary, null, 2));

  const mdLines = [
    '# AI Assistant Evaluation Results',
    '',
    `- **Date:** ${date}`,
    `- **Chat model:** \`${summary.chatModel}\``,
    `- **Embedding model:** \`${summary.embedModel}\``,
    `- **Delay between questions:** \`${evalDelayMs}ms\``,
    `- **Initial index sync wait:** \`${evalInitDelayMs}ms\``,
    '- **Required order before running:** `npm run seed`, then `npm run ingest`, then `npm run eval` (in `server/`)',
    '',
    '## Summary',
    '',
    '| Metric | Score |',
    '| --- | --- |',
    `| Retrieval hit rate | ${retrievalHits}/${answerableTotal} (${retrievalHitRate}%) |`,
    `| Answer accuracy | ${answerCorrect}/${answerableTotal} (${answerAccuracy}%) |`,
    `| Refusal accuracy | ${refusalCorrect}/${refusalTotal} (${refusalAccuracy}%) |`,
    `| Errors | ${errorCount} |`,
    '',
    '## Per-Question Results',
    '',
    '| ID | Type | Retrieval Hit | Refused | Status | Question |',
    '| --- | --- | --- | --- | --- | --- |',
    ...results.map((r) =>
      `| ${r.id} | ${r.shouldRefuse ? 'refuse' : 'answer'} | ${r.retrievalHit === null ? '—' : (r.retrievalHit ? 'yes' : 'no')} | ${r.status === 'ERROR' ? '—' : (r.refused ? 'yes' : 'no')} | ${r.status} | ${r.question.replace(/\|/g, '\\|')} |`
    ),
    '',
  ];

  const docsDir = path.join(__dirname, '..', '..', 'docs');
  fs.mkdirSync(docsDir, { recursive: true });
  fs.writeFileSync(path.join(docsDir, 'eval-results.md'), mdLines.join('\n'));

  console.log(`Eval complete: Retrieval ${retrievalHitRate}% (${retrievalHits}/${answerableTotal}), Answer ${answerAccuracy}% (${answerCorrect}/${answerableTotal}), Refusal ${refusalAccuracy}% (${refusalCorrect}/${refusalTotal}), Errors ${errorCount}`);
}

runEval().catch((error) => {
  console.error('Eval failed:', error.message);
  process.exit(1);
});
