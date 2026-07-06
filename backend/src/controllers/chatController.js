const DocumentModel = require('../models/Document');
const Message = require('../models/Message');
const Usage = require('../models/Usage');
const { embedText } = require('../services/EmbeddingService');
const { searchSimilarChunks } = require('../services/VectorSearchService');
const { streamComplete, extractCitations } = require('../services/LLMService');
const { findOwned } = require('./workspaceController');

const HISTORY_LIMIT = 3;
const TOP_K = 3;

async function enrichChunksWithDocNames(chunks) {
  const documentIds = [...new Set(chunks.map((c) => c.documentId.toString()))];
  const documents = await DocumentModel.find({ _id: { $in: documentIds } }).lean();
  const docById = Object.fromEntries(documents.map((d) => [d._id.toString(), d]));
  return chunks.map((c) => ({
    ...c,
    documentName: docById[c.documentId.toString()]?.originalName || 'Unknown document',
  }));
}

async function recordUsage(userId, inputTokens, outputTokens) {
  const date = new Date().toISOString().slice(0, 10);
  await Usage.findOneAndUpdate(
    { userId, date },
    { $inc: { inputTokens, outputTokens, requestCount: 1 } },
    { upsert: true }
  );
}

/**
 * POST /api/workspaces/:id/chat
 * Persists the user message immediately, kicks off retrieval + streaming
 * generation asynchronously (pushed to the client over Socket.io), and
 * returns the pending assistant message id right away so the client can
 * correlate incoming "chat:token"/"chat:done" events.
 */
async function postChat(req, res, next) {
  try {
    const workspace = await findOwned(req.params.id, req.user.id);
    const { message, documentId } = req.body;
    console.log("BODY =", req.body);
    console.log("MESSAGE =", message);

    const userMessage = await Message.create({
      workspaceId: workspace._id,
      userId: req.user.id,
      role: 'user',
      content: message,
    });

    const assistantMessage = await Message.create({
      workspaceId: workspace._id,
    userId: req.user.id,
    role: 'assistant',
    content: 'Thinking...',
    });

    res.status(202).json({ messageId: assistantMessage._id, userMessageId: userMessage._id });

    // Fire and forget - streamed via Socket.io. Errors are emitted as a
    // socket event rather than an HTTP response since the response has
    // already been sent.
    runRagPipeline({ req, workspace, userMessage, assistantMessage, documentId, message }).catch(
      async (err) => {
        // eslint-disable-next-line no-console
        console.error('[chat] pipeline error', err);
        const io = req.app.get('io');
        io?.to(`workspace:${workspace._id}`).emit('chat:error', {
          messageId: assistantMessage._id,
          error: 'Failed to generate a response. Please try again.',
        });
      }
    );
  } catch (err) {
    next(err);
  }
}

async function runRagPipeline({ req, workspace, assistantMessage, documentId, message }) {
  const io = req.app.get('io');
  const room = `workspace:${workspace._id}`;

  console.time("Embedding");
const queryEmbedding = await embedText(message);
console.timeEnd("Embedding");
 console.time("Vector Search");

const rawChunks = await searchSimilarChunks({
  queryEmbedding,
  workspaceId: workspace._id,
  documentId: documentId || null,
  k: TOP_K,
});

console.timeEnd("Vector Search");
  const chunks = await enrichChunksWithDocNames(rawChunks);

  const history = await Message.find({ workspaceId: workspace._id, _id: { $ne: assistantMessage._id } })
    .sort({ createdAt: -1 })
    .limit(HISTORY_LIMIT)
    .lean();
  history.reverse();

 console.time("LLM");

const { text, inputTokens, outputTokens } = await streamComplete({
  chunks,
  history: history.slice(0, -1),
  question: message,
  onToken: (delta) => {
    io?.to(room).emit("chat:token", {
      messageId: assistantMessage._id,
      token: delta,
    });
  },
});

console.timeEnd("LLM");

  const finalText = text.trim() || "I couldn't find anything relevant in the selected documents to answer that.";
  const citations = extractCitations(finalText, chunks);

  assistantMessage.content = finalText;
  assistantMessage.citations = citations;
  assistantMessage.retrievedChunkIds = chunks.map((c) => c._id);
  assistantMessage.tokensUsed = { input: inputTokens, output: outputTokens };
  await assistantMessage.save();

  await recordUsage(req.user.id, inputTokens, outputTokens);

  io?.to(room).emit('chat:done', {
    messageId: assistantMessage._id,
    citations,
    tokensUsed: { input: inputTokens, output: outputTokens },
  });
}

async function listMessages(req, res, next) {
  try {
    await findOwned(req.params.id, req.user.id);
    const messages = await Message.find({ workspaceId: req.params.id }).sort({ createdAt: 1 });
    res.json({ messages });
  } catch (err) {
    next(err);
  }
}

module.exports = { postChat, listMessages, runRagPipeline };
