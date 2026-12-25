const request = require('supertest');
const app = require('../app');
const { seedData } = require('../scripts/seed');
const User = require('../models/User');
const { connectTestDb, clearTestDb, closeTestDb } = require('./setupDb');

describe('API /api/auth', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    await seedData();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  test('POST /register returns 400 when required fields are missing', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'bad@college.edu' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBeTruthy();
  });

  test('POST /register returns 400 on duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: 'aarav@college.edu',
      password: 'password123',
      role: 'student',
      branch: 'CSE',
      cgpa: 8.0,
      backlogs: 0,
    });
    expect([400, 409]).toContain(res.status);
  });

  test('POST /login succeeds for seeded student and fails for wrong password', async () => {
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aarav@college.edu', password: 'student123' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
    expect(ok.body.password).toBeUndefined();

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aarav@college.edu', password: 'wrong' });
    expect(bad.status).toBe(401);
  });

  test('GET /me rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('GET /me never exposes password, resumeText, or resumeEmbedding', async () => {
    await User.findOneAndUpdate(
      { email: 'aarav@college.edu' },
      {
        $set: {
          resumeText: 'PRIVATE_RESUME_CONTENT',
          resumeEmbedding: [0.1, 0.2, 0.3],
          skills: ['javascript'],
        },
      }
    );

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aarav@college.edu', password: 'student123' });

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);

    expect(me.status).toBe(200);
    expect(me.body.password).toBeUndefined();
    expect(me.body.resumeText).toBeUndefined();
    expect(me.body.resumeEmbedding).toBeUndefined();
    expect(me.body.skills).toEqual(['javascript']);
  });
});
