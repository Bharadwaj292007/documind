const { Worker } = require('bullmq');
const { connection } = require('../config/redis');
const { connectDB } = require('../config/db');

const { DOCUMENT_QUEUE_NAME } = require('./queue');

const DocumentModel = require('../models/Document');
const Chunk = require('../models/Chunk');

const StorageService = require('../services/StorageService');
const { extractText, chunkText } = require('../services/ChunkingService');

// 🔥 IMPORTANT: THIS MUST BE YOUR OPTION B EMBEDDING FILE
const { embedTexts } = require('../services/EmbeddingService');

let io = null;

// optional socket injection
function attachIo(socketIoInstance) {
  io = socketIoInstance;
}

function emitStatus(workspaceId, documentId, status, errorMessage) {
  if (io) {
    io.to(`workspace:${workspaceId}`).emit('document:status', {
      documentId: documentId.toString(),
      status,
      errorMessage: errorMessage || null,
    });
  }
}

async function processDocumentJob(job) {
  const { documentId } = job.data;

  const doc = await DocumentModel.findById(documentId);

  if (!doc) {
    console.warn(`[worker] Document not found: ${documentId}`);
    return;
  }

  try {
    // 1. read file
    const buffer = await StorageService.readBuffer(doc.filename);

    // 2. extract text
    const { text, pageCount } = await extractText(buffer, doc.mimeType);

    if (!text || !text.trim()) {
      throw new Error('No extractable text found in document');
    }

    // 3. chunk text
    const chunks = chunkText(text);

    if (!chunks.length) {
      throw new Error('Chunking failed: no chunks created');
    }

    // 4. embeddings (OPTION B → NO OPENAI)
    const embeddings = await embedTexts(chunks.map(c => c.text));

    // 5. save chunks
    const chunkDocs = chunks.map((c, i) => ({
      documentId: doc._id,
      workspaceId: doc.workspaceId,
      text: c.text,
      embedding: embeddings[i],
      chunkIndex: c.chunkIndex,
      pageNumber: null,
      charStart: c.charStart,
      charEnd: c.charEnd,
    }));

    await Chunk.insertMany(chunkDocs);

    // 6. update document status
    doc.status = 'ready';
    doc.pageCount = pageCount;
    doc.errorMessage = null;
    await doc.save();

    emitStatus(doc.workspaceId, doc._id, 'ready');

    console.log(`[worker] Document processed: ${doc._id}`);
  } catch (err) {
    console.error('[worker] Error:', err.message);

    doc.status = 'failed';
    doc.errorMessage = err.message;
    await doc.save();

    emitStatus(doc.workspaceId, doc._id, 'failed', err.message);

    throw err;
  }
}

function startWorker() {
  const worker = new Worker(DOCUMENT_QUEUE_NAME, processDocumentJob, {
    connection,
    concurrency: 2,
  });

  worker.on('completed', (job) => {
    console.log(`[worker] Job ${job.id} completed`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[worker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}

// run standalone worker
if (require.main === module) {
  connectDB().then(() => {
    startWorker();
    console.log('[worker] Document processing worker started');
  });
}

module.exports = {
  startWorker,
  processDocumentJob,
  attachIo,
};