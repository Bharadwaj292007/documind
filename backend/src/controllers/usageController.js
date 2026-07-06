const Usage = require('../models/Usage');

// Rough blended cost estimate for the usage dashboard. Not exact billing.
const COST_PER_1K_INPUT = 0.003; // Claude Sonnet-class pricing, USD
const COST_PER_1K_OUTPUT = 0.015;

async function me(req, res, next) {
  try {
    const monthPrefix = new Date().toISOString().slice(0, 7); // YYYY-MM
    const records = await Usage.find({ userId: req.user.id, date: { $regex: `^${monthPrefix}` } }).sort({ date: 1 });

    const totals = records.reduce(
      (acc, r) => {
        acc.inputTokens += r.inputTokens;
        acc.outputTokens += r.outputTokens;
        acc.requestCount += r.requestCount;
        return acc;
      },
      { inputTokens: 0, outputTokens: 0, requestCount: 0 }
    );

    const estimatedCostUsd =
      (totals.inputTokens / 1000) * COST_PER_1K_INPUT + (totals.outputTokens / 1000) * COST_PER_1K_OUTPUT;

    res.json({
      month: monthPrefix,
      daily: records,
      totals: { ...totals, estimatedCostUsd: Number(estimatedCostUsd.toFixed(4)) },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { me };
