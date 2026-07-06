const axios = require("axios");
const env = require("../config/env");

const OLLAMA_URL =
  process.env.OLLAMA_URL || "http://host.docker.internal:11434";

const MODEL =
  process.env.OLLAMA_MODEL || "qwen2.5:3b";

const SYSTEM_PROMPT = `
You are DocuMind.

Answer ONLY using the provided document context.

If the answer is not in the context, reply:
"The uploaded documents do not contain enough information to answer this question."

Never invent information.
`;

function buildContextBlock(chunks) {
  return chunks
    .map((c, i) => {
      const text =
        c.text.length > 800
          ? c.text.substring(0, 800)
          : c.text;

      return `[${i + 1}] ${c.documentName}\n${text}`;
    })
    .join("\n\n");
}

function buildPrompt({ chunks, history, question }) {
  const context = buildContextBlock(chunks);

  const previous = (history || [])
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");

  return `
${SYSTEM_PROMPT}

Context:

${context}

Conversation:

${previous}

Question:

${question}

Answer:
`;
}

async function complete({ chunks, history, question }) {
  const prompt = buildPrompt({
    chunks,
    history,
    question,
  });
console.log("Prompt length:", prompt.length);
console.time("LLM");
const start = Date.now();
const response = await axios.post(
  `${OLLAMA_URL}/api/generate`,
  {
    model: MODEL,
    prompt,
    stream: false,
    options: {
  temperature: 0.2,
  num_predict: 512,
  num_ctx: 4096,
}
  }
);
console.log(
  "LLM generation:",
  ((Date.now() - start) / 1000).toFixed(2),
  "seconds"
);
console.timeEnd("LLM");
  return {
    text: response.data.response,
    inputTokens: 0,
    outputTokens: 0,
  };
}

async function streamComplete({
  chunks,
  history,
  question,
  onToken,
}) {
  const result = await complete({
    chunks,
    history,
    question,
  });

  if (onToken) {
    onToken(result.text);
  }

  return result;
}

function extractCitations(text, chunks) {
  return chunks.map((chunk, index) => ({
    marker: index + 1,
    chunkId: chunk._id,
    documentId: chunk.documentId,
    documentName: chunk.documentName,
    page: chunk.pageNumber || null,
    snippet: chunk.text.slice(0, 250),
  }));
}

module.exports = {
  complete,
  streamComplete,
  extractCitations,
  SYSTEM_PROMPT,
};