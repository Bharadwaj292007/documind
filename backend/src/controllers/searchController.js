const DocumentModel = require('../models/Document');
const { embedText } = require('../services/EmbeddingService');
const { searchSimilarChunks } = require('../services/VectorSearchService');
const { findOwned } = require('./workspaceController');

async function search(req, res, next) {
  try {
    await findOwned(req.params.id, req.user.id);
    const { query, documentId } = req.body;

    const queryEmbedding = await embedText(query);
    const results = await searchSimilarChunks({
      queryEmbedding,
      workspaceId: req.params.id,
      documentId: documentId || null,
      k: 10,
    });

    const documentIds = [...new Set(results.map((r) => r.documentId.toString()))];
    const documents = await DocumentModel.find({ _id: { $in: documentIds } }).lean();
    const docById = Object.fromEntries(documents.map((d) => [d._id.toString(), d]));

    const enriched = results.map((r) => ({
      chunkId: r._id,
      documentId: r.documentId,
      documentName: docById[r.documentId.toString()]?.originalName || 'Unknown document',
      page: r.pageNumber || null,
      text: r.text,
      score: r.score,
    }));

    res.json({ results: enriched });
  } catch (err) {
    next(err);
  }
}

module.exports = { search };
