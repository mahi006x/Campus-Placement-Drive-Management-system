const request = require('supertest');
const app = require('../app');
const { seedData } = require('../scripts/seed');
const llm = require('../services/llm');
const retrieve = require('../services/retrieve');
const { REFUSAL_MESSAGE } = require('../services/assistant');
const { connectTestDb, clearTestDb, closeTestDb } = require('./setupDb');

describe('API /api/assistant/ask', () => {
  let token;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    await connectTestDb();
    await clearTestDb();
    await seedData();
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aarav@college.edu', password: 'student123' });
    token = login.body.token;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  test('returns 503 when LLM is not configured', async () => {
    jest.spyOn(llm, 'isConfigured').mockReturnValue(false);
    const res = await request(app)
      .post('/api/assistant/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'What is Google CGPA?' });
    expect(res.status).toBe(503);
  });

  test('returns 400 on invalid question length', async () => {
    jest.spyOn(llm, 'isConfigured').mockReturnValue(true);
    const res = await request(app)
      .post('/api/assistant/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'hi' });
    expect(res.status).toBe(400);
  });

  test('returns refusal with empty sources when no chunk clears MIN_SCORE', async () => {
    jest.spyOn(llm, 'isConfigured').mockReturnValue(true);
    jest.spyOn(llm, 'embed').mockResolvedValue([0.1, 0.2]);
    jest.spyOn(retrieve, 'retrieveChunks').mockResolvedValue([
      { id: 'c1', sourceType: 'policy', sourceId: 'p.md', title: 'Policy', text: 'text', score: 0.1 },
    ]);

    const res = await request(app)
      .post('/api/assistant/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'What is the weather today?' });

    expect(res.status).toBe(200);
    expect(res.body.answer).toBe(REFUSAL_MESSAGE);
    expect(res.body.sources).toEqual([]);
    expect(JSON.stringify(res.body)).not.toContain('embedding');
  });

  test('returns cited answer without leaking embeddings or raw chunk text', async () => {
    jest.spyOn(llm, 'isConfigured').mockReturnValue(true);
    jest.spyOn(llm, 'embed').mockResolvedValue([0.1, 0.2]);
    jest.spyOn(retrieve, 'retrieveChunks').mockResolvedValue([
      { id: 'c1', sourceType: 'policy', sourceId: 'p.md', title: 'Policy A', text: 'SECRET_CHUNK_A', embedding: [1, 2, 3], score: 0.9 },
      { id: 'c2', sourceType: 'policy', sourceId: 'g.md', title: 'Policy B', text: 'SECRET_CHUNK_B', embedding: [4, 5, 6], score: 0.85 },
    ]);
    jest.spyOn(llm, 'chat').mockResolvedValue('Minimum CGPA is 8.5 [1].');

    const res = await request(app)
      .post('/api/assistant/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'What is the minimum CGPA for Google?' });

    expect(res.status).toBe(200);
    expect(res.body.sources).toHaveLength(1);
    expect(res.body.sources[0].id).toBe(1);
    expect(JSON.stringify(res.body)).not.toContain('SECRET_CHUNK');
    expect(JSON.stringify(res.body)).not.toContain('embedding');
  });

  test('rate limits the 11th request in a minute with 429', async () => {
    jest.spyOn(llm, 'isConfigured').mockReturnValue(true);
    jest.spyOn(llm, 'embed').mockResolvedValue([0.1, 0.2]);
    jest.spyOn(retrieve, 'retrieveChunks').mockResolvedValue([]);

    let lastStatus;
    for (let i = 0; i < 8; i += 1) {
      const res = await request(app)
        .post('/api/assistant/ask')
        .set('Authorization', `Bearer ${token}`)
        .send({ question: `Rate limit test question ${i}` });
      lastStatus = res.status;
    }
    // 4 prior tests in this file already consumed 4 requests from the same user bucket (total 12 > 10)
    expect(lastStatus).toBe(429);
  });
});
