const request = require('supertest');
const createApp = require('../src/app');
const db = require('./helpers/db');
const Chunk = require('../src/models/Chunk');
const Message = require('../src/models/Message');
const Usage = require('../src/models/Usage');

jest.mock('../src/services/EmbeddingService', () => ({
  embedText: jest.fn().mockResolvedValue([1, 0, 0]),
  embedTexts: jest.fn().mockResolvedValue([[1, 0, 0]]),
}));

jest.mock('../src/services/LLMService', () => {
  const actual = jest.requireActual('../src/services/LLMService');
  return {
    ...actual,
    streamComplete: jest.fn().mockImplementation(async ({ onToken }) => {
      const answer = 'Photosynthesis converts light into energy [1].';
      for (const word of answer.split(' ')) {
        onToken(`${word} `);
      }
      return { text: answer, inputTokens: 42, outputTokens: 13 };
    }),
  };
});

const app = createApp();

beforeAll(async () => db.connect());
afterEach(async () => db.clearDatabase());
afterAll(async () => db.closeDatabase());

async function setupWorkspaceWithChunk() {
  const authRes = await request(app).post('/api/auth/register').send({
    email: 'darwin@example.com',
    password: 'supersecret1',
    name: 'Charles Darwin',
  });
  const token = authRes.body.accessToken;
  const userId = authRes.body.user._id;

  const wsRes = await request(app)
    .post('/api/workspaces')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Biology' });
  const workspace = wsRes.body.workspace;

  const doc = await require('../src/models/Document').create({
    workspaceId: workspace._id,
    userId,
    filename: 'bio.txt',
    originalName: 'biology-notes.txt',
    mimeType: 'text/plain',
    sizeBytes: 100,
    status: 'ready',
  });

  await Chunk.create({
    documentId: doc._id,
    workspaceId: workspace._id,
    text: 'Plants use sunlight, water, and carbon dioxide to produce oxygen and energy.',
    embedding: [1, 0, 0], // matches mocked query embedding exactly -> top hit
    chunkIndex: 0,
    charStart: 0,
    charEnd: 76,
  });

  return { token, workspace, doc };
}

async function waitForAssistantMessage(messageId, attempts = 20) {
  for (let i = 0; i < attempts; i += 1) {
    const msg = await Message.findById(messageId);
    if (msg && msg.content) return msg;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Timed out waiting for assistant message to complete');
}

describe('RAG chat endpoint', () => {
  test('retrieves context, calls the LLM, and stores citations', async () => {
    const { token, workspace } = await setupWorkspaceWithChunk();

    const chatRes = await request(app)
      .post(`/api/workspaces/${workspace._id}/chat`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'How does photosynthesis work?' });

    expect(chatRes.status).toBe(202);
    expect(chatRes.body.messageId).toBeDefined();

    const assistantMessage = await waitForAssistantMessage(chatRes.body.messageId);
    expect(assistantMessage.content).toContain('Photosynthesis');
    expect(assistantMessage.citations).toHaveLength(1);
    expect(assistantMessage.citations[0].documentName).toBe('biology-notes.txt');
    expect(assistantMessage.tokensUsed.input).toBe(42);
    expect(assistantMessage.tokensUsed.output).toBe(13);
  });

  test('records token usage for the user', async () => {
    const { token, workspace } = await setupWorkspaceWithChunk();

    const chatRes = await request(app)
      .post(`/api/workspaces/${workspace._id}/chat`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'How does photosynthesis work?' });

    await waitForAssistantMessage(chatRes.body.messageId);

    const usageRecords = await Usage.find({});
    expect(usageRecords).toHaveLength(1);
    expect(usageRecords[0].inputTokens).toBe(42);
    expect(usageRecords[0].outputTokens).toBe(13);
  });

  test('persists the user message immediately alongside the pending assistant message', async () => {
    const { token, workspace } = await setupWorkspaceWithChunk();

    await request(app)
      .post(`/api/workspaces/${workspace._id}/chat`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'What do plants need?' });

    const messages = await Message.find({ workspaceId: workspace._id }).sort({ createdAt: 1 });
    expect(messages[0].role).toBe('user');
    expect(messages[0].content).toBe('What do plants need?');
    expect(messages[1].role).toBe('assistant');
  });
});
