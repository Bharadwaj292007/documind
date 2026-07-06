const mongoose = require('mongoose');

const CitationSchema = new mongoose.Schema(
  {
    marker: { type: Number, required: true }, // e.g. 1 for [1]
    chunkId: { type: mongoose.Schema.Types.ObjectId, ref: 'Chunk', required: true },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    documentName: { type: String },
    page: { type: Number, default: null },
    snippet: { type: String },
  },
  { _id: false }
);

const MessageSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, default: '' },
    citations: { type: [CitationSchema], default: [] },
    retrievedChunkIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    tokensUsed: {
      input: { type: Number, default: 0 },
      output: { type: Number, default: 0 },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('Message', MessageSchema);
