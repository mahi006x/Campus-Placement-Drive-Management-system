# System Architecture

```mermaid
flowchart LR
    User["Student / Admin Browser"] --> Client["React 19 + Vite (Vercel)"]
    Client --> API["Node + Express API (Render)"]

    API --> Mongo["MongoDB Atlas<br/>(users, drives, registrations, knowledge_chunks + Vector Search)"]
    API --> LLM["OpenAI-compatible LLM API<br/>(Embeddings & Chat)"]
    API -->|"X-Internal-Key (2s timeout, 60s breaker)"| Elig["Spring Boot Eligibility Service<br/>(Java 17, Rule Engine)"]
    Elig --> MySQL["MySQL 8<br/>(Flyway eligibility_audit)"]
```

## Key Design Decisions

- **Fail-over to local rules (never fail-open):** When the Spring Boot service is unconfigured, sleeping on free tier, times out (>2s), or returns a non-2xx status (including `401`), `server/services/eligibilityClient.js` opens a 60-second circuit breaker, logs a warning, and evaluates `checkEligibilityAll()` locally so every failing reason is returned consistently.
- **Audit isolation:** Audit persistence failures in `eligibility-service` are logged and never block or fail eligibility decisions.
- **Live RAG enrichment:** Seat counts and drive dates change frequently, so they are excluded from embedded chunks and injected live from MongoDB at query time.
- **Resume privacy:** Uploaded PDFs are parsed in memory only (never written to disk), `resumeText` and `resumeEmbedding` use `select: false`, and admins receive only extracted skills and computed match scores.
