const request = require('supertest');
const path = require('path');
const fs = require('fs');
const os = require('os');
const createApp = require('../src/app');
const db = require('./helpers/db');

// Enqueueing touches Redis/BullMQ; mock it so these tests only exercise
// upload validation, not the queue/worker.
jest.mock('../src/jobs/queue', () => ({
  enqueueDocumentProcessing: jest.fn().mockResolvedValue(undefined),
}));

const app = createApp();

beforeAll(async () => db.connect());
afterEach(async () => db.clearDatabase());
afterAll(async () => db.closeDatabase());

async function setup() {
  const res = await request(app).post('/api/auth/register').send({
    email: 'marie@example.com',
    password: 'supersecret1',
    name: 'Marie Curie',
  });
  const token = res.body.accessToken;
  const wsRes = await request(app)
    .post('/api/workspaces')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Docs' });
  return { token, workspaceId: wsRes.body.workspace._id };
}

describe('Document upload validation', () => {
  test('accepts a valid .txt file and enqueues processing', async () => {
    const { token, workspaceId } = await setup();
    const tmpFile = path.join(os.tmpdir(), 'note.txt');
    fs.writeFileSync(tmpFile, 'Hello, this is a test document about photosynthesis.');

    const res = await request(app)
      .post(`/api/workspaces/${workspaceId}/documents`)
      .set('Authorization', `Bearer ${token}`)
      .attach('file', tmpFile);

    expect(res.status).toBe(201);
    expect(res.body.document.status).toBe('processing');
    expect(res.body.document.originalName).toBe('note.txt');

    fs.unlinkSync(tmpFile);
  });

  test('rejects an unsupported file type', async () => {
    const { token, workspaceId } = await setup();
    const tmpFile = path.join(os.tmpdir(), 'image.png');
    fs.writeFileSync(tmpFile, Buffer.from([0x89, 0x50, 0x4e, 0x47]));

    const res = await request(app)
      .post(`/api/workspaces/${workspaceId}/documents`)
      .set('Authorization', `Bearer ${token}`)
      .attach('file', tmpFile);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');

    fs.unlinkSync(tmpFile);
  });

  test('rejects upload with no file attached', async () => {
    const { token, workspaceId } = await setup();
    const res = await request(app)
      .post(`/api/workspaces/${workspaceId}/documents`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_FILE');
  });
});
