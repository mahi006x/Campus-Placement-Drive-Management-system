const request = require('supertest');
const app = require('../app');
const Drive = require('../models/Drive');
const Registration = require('../models/Registration');
const { seedData } = require('../scripts/seed');
const { connectTestDb, clearTestDb, closeTestDb } = require('./setupDb');

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}

describe('API /api/registrations', () => {
  let adminToken;
  let aaravToken;
  let ananyaToken;
  let kabirToken;
  let drivesByName;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    delete process.env.ELIGIBILITY_SERVICE_URL;
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    const { drives } = await seedData();
    drivesByName = Object.fromEntries(drives.map((d) => [d.companyName, d]));
    adminToken = await loginAs('admin@college.edu', 'admin123');
    aaravToken = await loginAs('aarav@college.edu', 'student123');
    ananyaToken = await loginAs('ananya@college.edu', 'student123');
    kabirToken = await loginAs('kabir@college.edu', 'student123');
  });

  afterAll(async () => {
    await closeTestDb();
  });

  test('eligible student registers and seatsAvailable decrements', async () => {
    const google = drivesByName.Google;
    const res = await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ driveId: String(google._id) });

    expect(res.status).toBe(201);
    const updated = await Drive.findById(google._id);
    expect(updated.seatsAvailable).toBe(4);
  });

  test('ineligible student gets 400 with all failing reasons', async () => {
    const google = drivesByName.Google;
    const res = await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${kabirToken}`)
      .send({ driveId: String(google._id) });

    expect(res.status).toBe(400);
    expect(res.body.reasons).toHaveLength(3);
    expect(res.body.message).toBe(res.body.reasons[0]);
  });

  test('duplicate registration returns 409', async () => {
    const google = drivesByName.Google;
    await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ driveId: String(google._id) });

    const dup = await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ driveId: String(google._id) });

    expect(dup.status).toBe(409);
  });

  test('full drive (Cognizant, 0 seats) is rejected with 400', async () => {
    const cognizant = drivesByName['Cognizant GenC Elevate'];
    const res = await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ driveId: String(cognizant._id) });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/no seats/i);
  });

  test('concurrency: two simultaneous registrations for 1 seat leave exactly 1 registration and 0 seats', async () => {
    const tcs = drivesByName['TCS Ninja'];
    await Drive.findByIdAndUpdate(tcs._id, { $set: { seatsAvailable: 1 } });

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/registrations')
        .set('Authorization', `Bearer ${aaravToken}`)
        .send({ driveId: String(tcs._id) }),
      request(app)
        .post('/api/registrations')
        .set('Authorization', `Bearer ${ananyaToken}`)
        .send({ driveId: String(tcs._id) }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 400]);

    const updated = await Drive.findById(tcs._id);
    expect(updated.seatsAvailable).toBe(0);

    const count = await Registration.countDocuments({ driveId: tcs._id });
    expect(count).toBe(1);
  });

  test('admin can update status and view stats; students get 403', async () => {
    const google = drivesByName.Google;
    const reg = await request(app)
      .post('/api/registrations')
      .set('Authorization', `Bearer ${aaravToken}`)
      .send({ driveId: String(google._id) });

    expect((await request(app).get('/api/registrations/stats').set('Authorization', `Bearer ${aaravToken}`)).status).toBe(403);
    expect((await request(app).put(`/api/registrations/${reg.body._id}/status`).set('Authorization', `Bearer ${aaravToken}`).send({ status: 'Shortlisted' })).status).toBe(403);

    const updated = await request(app)
      .put(`/api/registrations/${reg.body._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Shortlisted' });
    expect(updated.status).toBe(200);
    expect(updated.body.status).toBe('Shortlisted');

    const stats = await request(app)
      .get('/api/registrations/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(stats.status).toBe(200);
    expect(stats.body.totalDrives).toBe(6);
    expect(stats.body.totalRegistrations).toBe(1);
  });
});
