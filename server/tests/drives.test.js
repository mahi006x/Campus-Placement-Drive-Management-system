const request = require('supertest');
const app = require('../app');
const { seedData } = require('../scripts/seed');
const llm = require('../services/llm');
const ingest = require('../services/ingest');
const { connectTestDb, clearTestDb, closeTestDb } = require('./setupDb');

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}

describe('API /api/drives', () => {
  let adminToken;
  let studentToken;
  let seededDrives;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    const seeded = await seedData();
    seededDrives = seeded.drives;
    adminToken = await loginAs('admin@college.edu', 'admin123');
    studentToken = await loginAs('aarav@college.edu', 'student123');
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await closeTestDb();
  });

  test('students get 403 on create, update, and delete', async () => {
    const driveId = String(seededDrives[0]._id);
    const payload = {
      companyName: 'TestCo',
      role: 'SWE',
      packageLPA: 10,
      eligibleBranches: ['CSE'],
      minCGPA: 7,
      maxBacklogs: 0,
      driveDate: new Date().toISOString(),
      description: 'Test drive',
    };

    expect((await request(app).post('/api/drives').set('Authorization', `Bearer ${studentToken}`).send(payload)).status).toBe(403);
    expect((await request(app).put(`/api/drives/${driveId}`).set('Authorization', `Bearer ${studentToken}`).send({ role: 'New' })).status).toBe(403);
    expect((await request(app).delete(`/api/drives/${driveId}`).set('Authorization', `Bearer ${studentToken}`)).status).toBe(403);
  });

  test('admin can create, update, and delete a drive', async () => {
    const create = await request(app)
      .post('/api/drives')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        companyName: 'Atlassian',
        role: 'SDE',
        packageLPA: 25,
        eligibleBranches: ['CSE', 'ECE'],
        requiredSkills: ['react', 'java'],
        minCGPA: 8.0,
        maxBacklogs: 0,
        driveDate: new Date(Date.now() + 86400000).toISOString(),
        description: 'Collaboration tools.',
        seatsAvailable: 10,
      });

    expect(create.status).toBe(201);
    expect(create.body.requiredSkills).toEqual(['react', 'java']);
    const id = create.body._id;

    const update = await request(app)
      .put(`/api/drives/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ minCGPA: 7.5 });
    expect(update.status).toBe(200);
    expect(update.body.minCGPA).toBe(7.5);

    const del = await request(app)
      .delete(`/api/drives/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);
  });

  test('validates negative package, CGPA out of range, and empty branches', async () => {
    const base = {
      companyName: 'BadCo',
      role: 'SWE',
      packageLPA: -5,
      eligibleBranches: ['CSE'],
      minCGPA: 7,
      maxBacklogs: 0,
      driveDate: new Date().toISOString(),
      description: 'Desc',
    };

    expect((await request(app).post('/api/drives').set('Authorization', `Bearer ${adminToken}`).send(base)).status).toBe(400);
    expect((await request(app).post('/api/drives').set('Authorization', `Bearer ${adminToken}`).send({ ...base, packageLPA: 5, minCGPA: 11 })).status).toBe(400);
    expect((await request(app).post('/api/drives').set('Authorization', `Bearer ${adminToken}`).send({ ...base, packageLPA: 5, eligibleBranches: [] })).status).toBe(400);
    expect((await request(app).post('/api/drives').set('Authorization', `Bearer ${adminToken}`).send({ ...base, packageLPA: 5, requiredSkills: 'not-array' })).status).toBe(400);
  });

  test('drive sync hook failure does not fail the HTTP response', async () => {
    jest.spyOn(llm, 'isConfigured').mockReturnValue(true);
    jest.spyOn(ingest, 'syncDrive').mockRejectedValue(new Error('Simulated sync failure'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app)
      .post('/api/drives')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        companyName: 'SyncFailCo',
        role: 'Backend',
        packageLPA: 12,
        eligibleBranches: ['CSE'],
        minCGPA: 6.5,
        maxBacklogs: 1,
        driveDate: new Date(Date.now() + 86400000).toISOString(),
        description: 'Should still return 201.',
      });

    expect(res.status).toBe(201);
  });
});
