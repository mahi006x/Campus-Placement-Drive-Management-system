# AI Assistant Evaluation Results

**Status:** Not yet run (requires configured LLM credentials and MongoDB Atlas Vector Search index).

## Prerequisites (PowerShell)

`seed.js` creates drives directly through the Mongoose model, so auto-sync hooks do not run during seeding. Run these steps in order from `server/`:

```powershell
npm run seed
npm run create-index
npm run ingest
npm run eval
```

## Summary

| Metric | Score |
| --- | --- |
| Retrieval hit rate | Not yet run |
| Answer accuracy | Not yet run |
| Refusal accuracy | Not yet run |

## Per-Question Results

| ID | Type | Retrieval Hit | Refused | Passed | Question |
| --- | --- | --- | --- | --- | --- |
| — | — | — | — | — | Run `npm run eval` to populate this table |
