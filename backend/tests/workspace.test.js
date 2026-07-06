const request = require('supertest');
const createApp = require('../src/app');
const db = require('./helpers/db');
const DocumentModel = require('../src/models/Document');
const Chunk = require('../src/models/Chunk');
const Message = require('../src/models/Message');
const Workspace = require('../src/models/Workspace');

const app = createApp();

beforeAll(async () => db.connect());
afterEach(async () => db.clearDatabase());
afterAll(async () => db.closeDatabase());

async function registerAndLogin() {
  const credentials = { email: 'grace@example.com', password: 'supersecret1', name: 'Grace Hopper' };
  const res = await request(app).post('/api/auth/register').send(credentials);
  return res.body.accessToken;
}

describe('Workspace CRUD', () => {
  test('creates and lists workspaces scoped to the user', async () => {
    const token = await registerAndLogin();

    const createRes = await request(app)
      .post('/api/workspaces')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Research Project' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.workspace.name).toBe('Research Project');

    const listRes = await request(app).get('/api/workspaces').set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.workspaces).toHaveLength(1);
  });

  test('renames a workspace', async () => {
    const token = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/workspaces')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Old Name' });

    const id = createRes.body.workspace._id;
    const renameRes = await request(app)
      .patch(`/api/workspaces/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'New Name' });

    expect(renameRes.status).toBe(200);
    expect(renameRes.body.workspace.name).toBe('New Name');
  });

  test('rejects access to another user\'s workspace', async () => {
    const tokenA = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/workspaces')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Private' });
    const id = createRes.body.workspace._id;

    const resB = await request(app).post('/api/auth/register').send({
      email: 'other@example.com',
      password: 'supersecret1',
      name: 'Other User',
    });
    const tokenB = resB.body.accessToken;

    const patchRes = await request(app)
      .patch(`/api/workspaces/${id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Hijacked' });

    expect(patchRes.status).toBe(404);
  });

  test('deleting a workspace cascades to documents, chunks, and messages', async () => {
    const token = await registerAndLogin();
    const createRes = await request(app)
      .post('/api/workspaces')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'To Delete' });
    const workspace = createRes.body.workspace;

    const doc = await DocumentModel.create({
      workspaceId: workspace._id,
      userId: workspace.userId,
      filename: 'fake.txt',
      originalName: 'fake.txt',
      mimeType: 'text/plain',
      sizeBytes: 10,
      status: 'ready',
    });
    await Chunk.create({
      documentId: doc._id,
      workspaceId: workspace._id,
      text: 'hello world',
      embedding: [0.1, 0.2],
      chunkIndex: 0,
      charStart: 0,
      charEnd: 11,
    });
    await Message.create({
      workspaceId: workspace._id,
      userId: workspace.userId,
      role: 'user',
      content: 'hi',
    });

    const deleteRes = await request(app)
      .delete(`/api/workspaces/${workspace._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.status).toBe(204);

    expect(await DocumentModel.countDocuments({ workspaceId: workspace._id })).toBe(0);
    expect(await Chunk.countDocuments({ workspaceId: workspace._id })).toBe(0);
    expect(await Message.countDocuments({ workspaceId: workspace._id })).toBe(0);
    expect(await Workspace.findById(workspace._id)).toBeNull();
  });
});
