const mongoose = require('mongoose');
const Chunk = require('../models/Chunk');
const env = require('../config/env');

function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Search for the top-k chunks most similar to queryEmbedding, scoped to a
 * workspace and optionally a single document.
 *
 * If MONGO_USE_ATLAS_VECTOR_SEARCH=true, this uses MongoDB Atlas's native
 * $vectorSearch aggregation stage against an index named "vector_index" on
 * the `chunks` collection (see Chunk.js for the index definition to create
 * in Atlas). Atlas Vector Search isn't available on a local/self-hosted
 * MongoDB instance (e.g. the `mongo` Docker service in docker-compose),
 * which is why we fall back to computing cosine similarity manually in
 * Node for the default local dev setup.
 */
async function searchSimilarChunks({ queryEmbedding, workspaceId, documentId = null, k = 5 }) {
  if (env.useAtlasVectorSearch) {
    return atlasVectorSearch({ queryEmbedding, workspaceId, documentId, k });
  }
  return manualCosineSearch({ queryEmbedding, workspaceId, documentId, k });
}

async function atlasVectorSearch({ queryEmbedding, workspaceId, documentId, k }) {
  const filter = documentId
    ? { documentId: new mongoose.Types.ObjectId(documentId) }
    : { workspaceId: new mongoose.Types.ObjectId(workspaceId) };

  const pipeline = [
    {
      $vectorSearch: {
        index: 'vector_index',
        path: 'embedding',
        queryVector: queryEmbedding,
        numCandidates: Math.max(k * 20, 100),
        limit: k,
        filter,
      },
    },
    {
      $project: {
        text: 1,
        documentId: 1,
        workspaceId: 1,
        chunkIndex: 1,
        pageNumber: 1,
        charStart: 1,
        charEnd: 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ];

  return Chunk.aggregate(pipeline);
}

async function manualCosineSearch({ queryEmbedding, workspaceId, documentId, k }) {
  const filter = documentId ? { documentId } : { workspaceId };
  // For a project of this scale, pulling the workspace's chunks into memory
  // and scoring them in Node is a reasonable trade-off vs. standing up
  // Atlas. This would not scale to very large corpora without an ANN index.
  const chunks = await Chunk.find(filter).lean();

  const scored = chunks.map((chunk) => ({
    ...chunk,
    score: cosineSimilarity(queryEmbedding, chunk.embedding),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k);
}

module.exports = { searchSimilarChunks, cosineSimilarity };
