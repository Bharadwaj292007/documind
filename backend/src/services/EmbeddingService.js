/**
 * OPTION B (NO OPENAI)
 * Simple deterministic embedding generator
 * Produces fixed-size vectors without any API
 */

const DIMENSIONS = 1536;

/**
 * Convert text → pseudo embedding vector
 */
function embedText(text) {
  const vector = new Array(DIMENSIONS).fill(0);

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    vector[i % DIMENSIONS] += code / 100;
  }

  // normalize
  const magnitude = Math.sqrt(vector.reduce((s, v) => s + v * v, 0)) || 1;
  return vector.map((v) => v / magnitude);
}

/**
 * Batch embedding
 */
async function embedTexts(texts) {
  return texts.map(embedText);
}

module.exports = { embedText, embedTexts };