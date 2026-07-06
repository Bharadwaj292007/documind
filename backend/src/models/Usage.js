const mongoose = require('mongoose');

const UsageSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true }, // YYYY-MM-DD bucket, one doc per user per day
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    requestCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

UsageSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Usage', UsageSchema);
