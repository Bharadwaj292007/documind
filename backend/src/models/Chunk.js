const mongoose = require('mongoose');

const ChunkSchema = new mongoose.Schema(
  {
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    text: { type: String, required: true },
    embedding: {
  type: [Number],
  default: []
},
    chunkIndex: { type: Number, required: true },
    pageNumber: { type: Number, default: null },
    charStart: { type: Number, required: true },
    charEnd: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Supports the manual-cosine-similarity fallback path efficiently enough
// for a project of this scale (fetch by workspace, score in Node).
ChunkSchema.index({ workspaceId: 1, documentId: 1 });

// If running on Atlas, create this separately via the Atlas UI/CLI:
//   { name: "vector_index", type: "vectorSearch",
//     fields: [{ type: "vector", path: "embedding", numDimensions: 1536,
//                similarity: "cosine" }] }

module.exports = mongoose.model('Chunk', ChunkSchema);
