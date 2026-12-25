# Campus Placement Drive Management System

![CI](https://github.com/mahi006x/Campus-Placement-Drive-Management-system/actions/workflows/ci.yml/badge.svg)

A full-stack campus placement management platform built with React 19, Express, MongoDB Atlas, an AI Placement Assistant (RAG), a Resume-to-Drive Matcher, and a Spring Boot eligibility microservice with a MySQL 8 audit log.

- **Live Frontend (Vercel):** https://campus-placement-drive-management-s.vercel.app
- **Live Backend (Render):** Deployed from `main` via Git integration

> **Note:** The Spring Boot `eligibility-service` runs **locally and in Docker Compose only** — it is not deployed on Render. In production on Render, the Express backend automatically evaluates eligibility using the local `checkEligibilityAll()` fallback in `server/utils/eligibility.js`.

## Features

- **Role-based portals (Student & Admin):** JWT authentication, drive browsing, atomic first-come-first-served seat allocation, duplicate registration blocking, real-time 10-second polling sync, and admin analytics dashboard.
- **AI Placement Assistant (`/assistant`):** Retrieval-Augmented Generation (RAG) over placement drives and policy docs (`server/knowledge/placement-policy.md`) using MongoDB Atlas Vector Search, live seat/date enrichment, caller-only eligibility checks, inline cited sources only, refusal guardrails, and per-user rate limiting (10 req/min).
- **Resume-to-Drive Matcher (`/profile`):** In-memory PDF upload (max 2 MB, `%PDF` magic-byte check, never written to disk), `zod`-validated structured skill extraction via LLM, editable skill chips, parenthetical/alias skill normalization, hybrid match scoring (60% skill overlap + 40% scaled cosine similarity), and admin ranked applicant table with expandable matched/missing skill breakdowns.
- **Eligibility Microservice (`eligibility-service/`):** Spring Boot 3.3 / Java 17 rule engine (`BranchRule`, `MinCgpaRule`, `MaxBacklogsRule`), Flyway-managed MySQL 8 audit log, `X-Internal-Key` constant-time auth, locked-down `/actuator/health` (`show-details=never`), OpenAPI/Swagger disabled outside `dev`, and shared 22-case parity contract (`contracts/eligibility-cases.json`) verified in both Jest and JUnit.
- **Tests, Docker & CI/CD:** Jest + Supertest + `mongodb-memory-server` API & concurrency tests, Playwright E2E suite (runs against Docker Compose with dedicated `campus_placement_e2e` DB), multi-stage Dockerfiles (`node:22-alpine`, Temurin 17, nginx), Docker Compose with `mongodb/mongodb-atlas-local`, and GitHub Actions CI.

## Architecture

```mermaid
flowchart LR
    User["Student / Admin Browser"] --> Client["React 19 + Vite (Vercel / nginx)"]
    Client --> API["Node 22 + Express API (Render / Docker)"]

    API --> Mongo["MongoDB Atlas / mongodb-atlas-local<br/>(users, drives, registrations, knowledge_chunks)"]
    API --> LLM["OpenAI-compatible LLM API<br/>(Embeddings & Chat)"]
    API -->|"X-Internal-Key (2s timeout, 60s breaker)"| Elig["Spring Boot Eligibility Service<br/>(Java 17, Rule Engine — local/Compose)"]
    Elig --> MySQL["MySQL 8<br/>(Flyway eligibility_audit)"]
```

## AI Assistant Evaluation Results

Measured with `server/eval/run.js` (`gemini-3.5-flash-lite` + `gemini-embedding-2-preview`, date `2026-12-25`, source: [docs/eval-results.md](docs/eval-results.md)):

| Metric | Score |
| --- | --- |
| Retrieval hit rate | 25/25 (100%) |
| Answer accuracy | 25/25 (100%) |
| Refusal accuracy | 6/6 (100%) |
| Errors | 0 |

## Environment Variables

Copy the `.env.example` files and fill in your values. Never commit real `.env` files.

### Server (`server/.env`)
| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port (default `5000`) |
| `MONGODB_URI` | MongoDB connection URI |
| `JWT_SECRET` | Secret for signing 30-day JWT tokens |
| `FRONTEND_URL` | Allowed CORS origin (e.g. `http://localhost:5173`) |
| `LLM_BASE_URL`, `LLM_API_KEY`, `EMBED_MODEL`, `CHAT_MODEL` | OpenAI-compatible provider config (optional; assistant returns `503` if unset) |
| `EMBED_DIMENSIONS` | Embedding dimension count used by `npm run create-index` |
| `VECTOR_INDEX_NAME` | Atlas Vector Search index name (default `chunk_vector_index`) |
| `MIN_SCORE`, `TOP_K` | Retrieval thresholds (defaults `0.55`, `5`) |
| `EVAL_DELAY_MS`, `EVAL_INIT_DELAY_MS` | Evaluation throttling / initial index sync wait (defaults `4000`, `15000`) |
| `ELIGIBILITY_SERVICE_URL`, `INTERNAL_API_KEY` | Optional Spring Boot microservice URL and shared header secret |

### Client (`client/.env`)
| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Backend API base URL (must include `/api`, e.g. `http://localhost:5000/api`) |

### Eligibility Service (`eligibility-service/`, env vars only)
| Variable | Purpose |
| --- | --- |
| `SERVER_PORT` | HTTP port (default `8081`) |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | MySQL 8 JDBC URL and credentials |
| `INTERNAL_API_KEY` | Shared secret checked in `X-Internal-Key` |

## Running with Docker Compose

1. Copy `.env.example` to `.env` if you want to override defaults.
2. Start the full stack:
   ```powershell
   docker compose up -d --build --wait
   ```
3. Seed the dedicated `campus_placement_e2e` database:
   ```powershell
   docker compose --profile seed run --rm seed
   ```
   > **Seed safety note:** `server/scripts/seed.js` refuses to run against any non-local MongoDB host unless `ALLOW_SEED=true`. In `docker-compose.yml`, `ALLOW_SEED=true` is set **only** on the one-shot `seed` service (because the compose hostname is `mongo`, not `localhost`), never on the `server` service or in root defaults.

| Service | URL |
| --- | --- |
| Client (nginx) | http://localhost:5173 |
| Express API | http://localhost:5000/api/health |
| Eligibility Service | http://localhost:8081/actuator/health |
| MongoDB (`mongodb-atlas-local`) | `localhost:27017` |
| MySQL 8 | `localhost:3307` (configurable via `MYSQL_PORT`, avoids clashing with local MySQL on `3306`) |

## Measured Test & Coverage Summary

| Suite | Command | Result |
| --- | --- | --- |
| Server API & Units (Jest + Supertest + `mongodb-memory-server`) | `cd server; npm test -- --coverage` | **9/9 suites, 66/66 tests passed** — Global coverage: Statements `60.09%`, Branches `47.26%`, Functions `57.26%`, Lines `61.05%` |
| Client Lint & Build (`oxlint` + Vite) | `cd client; npm run lint; npm run build` | **0 errors** (4 pre-existing warnings), production build clean |
| Eligibility Service (JUnit 5 + Mockito + MockMvc + H2 + JaCoCo) | `cd eligibility-service; .\mvnw.cmd -B verify` | **21/21 tests passed** — JaCoCo line coverage: `rule` `100.0%` (28/28), `service` `97.9%` (47/48), `config` `100.0%` (14/14) |
| Playwright E2E (Docker Compose, `campus_placement_e2e`) | `cd e2e; npx playwright test` | **8/8 passed** (scenarios 7 & 8 are UI tests with mocked API responses) |

## Running Tests

### Server API & Unit Tests (Jest + Supertest + `mongodb-memory-server`)
```powershell
cd server
npm test -- --coverage
```

### Client Lint & Build
```powershell
cd client
npm run lint
npm run build
```

### Eligibility Service (JUnit 5 + Mockito + MockMvc + H2 + JaCoCo)
```powershell
cd eligibility-service
.\mvnw.cmd -B verify
```

### Playwright E2E Suite (against Docker Compose)
```powershell
cd e2e
npm ci
npx playwright install chromium
npx playwright test
```
> **Note on E2E scenarios 7 and 8:** Scenarios 7 (`Assistant chat`) and 8 (`Resume match badges & admin Match %`) are **UI tests with mocked API responses** (via `page.route`), not full end-to-end tests of the live LLM assistant or resume matcher, so no real LLM API keys are needed in CI.

## Design Decisions

- **Live RAG enrichment:** `seatsAvailable` and `driveDate` change dynamically, so they are excluded from embedded chunks and injected live from MongoDB at query time.
- **Fail-over to local rules (never fail-open):** When the Spring Boot eligibility service is unconfigured, sleeping, times out (>2s), or returns non-2xx (including `401`), `eligibilityClient.js` opens a 60-second circuit breaker, logs a warning, and evaluates `checkEligibilityAll()` locally so every failing reason is returned consistently.
- **In-memory resume storage:** PDFs are parsed in memory only (Render disk is ephemeral), `resumeText` and `resumeEmbedding` use `select: false`, and admins receive only extracted skills and computed match scores.
- **Shared parity contract:** `contracts/eligibility-cases.json` (22 cases including `8.125` 3-decimal rounding) is executed by both Jest and JUnit to guarantee identical decisions and messages across Node and Java.

## Seed Accounts (dev / compose only)

- **Admin:** `admin@college.edu` / `admin123`
- **Students (`student123`):** `aarav@college.edu` (CSE, 9.20, 0), `ananya@college.edu` (ECE, 7.80, 1), `rohan@college.edu` (MECH, 6.50, 0), `kabir@college.edu` (CIVIL, 5.80, 3)
