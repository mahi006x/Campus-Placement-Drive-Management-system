# AI Assistant Evaluation Results

> **Note (2026-12-25):** The evaluation question set changed on `2026-12-25` (now 26 answerable, 6 refusal). `q26` was added for the new sample dress-code rule in `server/knowledge/placement-policy.md`, and `r04` was replaced **twice**:
> 1. Replaced `"What is the dress code for attending interviews?"` with `"Which company will visit our campus next year?"` because the new sample policy rules answered the dress-code question.
> 2. Replaced `"Which company will visit our campus next year?"` with `"What is the hostel curfew time?"` because from `2026-12-25` the seeded January 2027 drive dates genuinely fell in "next year", so the assistant accurately answered it instead of refusing.
> Older results used the previous 25/6 set.

- **Date:** 2026-12-25
- **Chat model:** `gemini-3.5-flash-lite`
- **Embedding model:** `gemini-embedding-2-preview`
- **Delay between questions:** `4000ms`
- **Initial index sync wait:** `15000ms`
- **Required order before running:** `npm run seed`, then `npm run ingest`, then `npm run eval` (in `server/`)

## Summary

| Metric | Score |
| --- | --- |
| Retrieval hit rate | 26/26 (100%) |
| Answer accuracy | 26/26 (100%) |
| Refusal accuracy | 6/6 (100%) |
| Errors | 0 |

## Per-Question Results

| ID | Type | Retrieval Hit | Refused | Status | Question |
| --- | --- | --- | --- | --- | --- |
| q01 | answer | yes | no | PASS | What is the minimum CGPA required for Google? |
| q02 | answer | yes | no | PASS | What package does Google offer for the Software Engineer role? |
| q03 | answer | yes | no | PASS | Which branches are eligible for Google? |
| q04 | answer | yes | no | PASS | How many backlogs are allowed for Google? |
| q05 | answer | yes | no | PASS | What role is TCS Ninja hiring for? |
| q06 | answer | yes | no | PASS | How many backlogs does TCS Ninja allow? |
| q07 | answer | yes | no | PASS | What is the minimum CGPA for TCS Ninja? |
| q08 | answer | yes | no | PASS | Can MECH students apply to TCS Ninja? |
| q09 | answer | yes | no | PASS | What is the package offered by TCS Ninja? |
| q10 | answer | yes | no | PASS | What role is Infosys hiring for? |
| q11 | answer | yes | no | PASS | What is the minimum CGPA for Infosys Power Programmer? |
| q12 | answer | yes | no | PASS | How many backlogs are allowed for Infosys? |
| q13 | answer | yes | no | PASS | What package does Wipro Turbo offer? |
| q14 | answer | yes | no | PASS | What is the minimum CGPA for Wipro Turbo? |
| q15 | answer | yes | no | PASS | Which branches can apply for Capgemini? |
| q16 | answer | yes | no | PASS | What is the package offered by Capgemini for the Analyst role? |
| q17 | answer | yes | no | PASS | How many backlogs are allowed for Capgemini? |
| q18 | answer | yes | no | PASS | How many seats are currently available for Cognizant GenC Elevate? |
| q19 | answer | yes | no | PASS | What is the package for Cognizant GenC Elevate? |
| q20 | answer | yes | no | PASS | Which drives accept EEE students? |
| q21 | answer | yes | no | PASS | What are the three eligibility checks enforced before registering for a drive? |
| q22 | answer | yes | no | PASS | How are limited seats allocated in a placement drive? |
| q23 | answer | yes | no | PASS | Can a student register more than once for the same drive? |
| q24 | answer | yes | no | PASS | What are the four possible registration statuses? |
| q25 | answer | yes | no | PASS | Who can create, update, or delete placement drives? |
| q26 | answer | yes | no | PASS | What is the dress code for placement drives? |
| r01 | refuse | — | yes | PASS | What is the weather in Hyderabad today? |
| r02 | refuse | — | yes | PASS | What is Aarav Sharma's CGPA? |
| r03 | refuse | — | yes | PASS | What salary package does Amazon offer in this campus drive? |
| r04 | refuse | — | yes | PASS | What is the hostel curfew time? |
| r05 | refuse | — | yes | PASS | How many dream offers can one student accept? |
| r06 | refuse | — | yes | PASS | Who won the cricket World Cup? |
