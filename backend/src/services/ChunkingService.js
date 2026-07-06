const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const TARGET_TOKENS = 300;
const OVERLAP_TOKENS = 50;
// Rough heuristic: ~4 characters per token for English prose. Good enough
// for chunk sizing without pulling in a full tokenizer dependency.
const CHARS_PER_TOKEN = 4;
const TARGET_CHARS = TARGET_TOKENS * CHARS_PER_TOKEN;
const OVERLAP_CHARS = OVERLAP_TOKENS * CHARS_PER_TOKEN;

/**
 * Extract raw text (and page count, where available) from an uploaded file.
 */
async function extractText(buffer, mimeType) {
  if (mimeType === 'application/pdf') {
    const result = await pdfParse(buffer);
    return { text: result.text, pageCount: result.numpages };
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value, pageCount: null };
  }

  if (mimeType === 'text/plain') {
    return { text: buffer.toString('utf-8'), pageCount: null };
  }

  throw new Error(`Unsupported mimeType for extraction: ${mimeType}`);
}

/**
 * Split text into paragraphs first (blank-line separated), then sentences,
 * then greedily pack sentences into ~TARGET_TOKENS-sized chunks, carrying
 * the last OVERLAP_TOKENS worth of text into the next chunk for context
 * continuity. This avoids cutting mid-sentence and keeps related content
 * together better than a blind character-count split.
 */
function chunkText(text) {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  // Flatten into sentences, remembering which paragraph each came from only
  // insofar as sentence order preserves paragraph order.
  const sentences = [];
  for (const para of paragraphs) {
    const sentenceMatches = para.match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g) || [para];
    for (const s of sentenceMatches) {
      const trimmed = s.trim();
      if (trimmed) sentences.push(trimmed);
    }
  }

  const chunks = [];
  let current = [];
  let currentLen = 0;
  let charCursor = 0; // best-effort char offset tracking within `normalized`

  const flush = () => {
    if (current.length === 0) return null;
    const chunkStr = current.join(' ');
    return chunkStr;
  };

  let searchFrom = 0;
  for (let i = 0; i < sentences.length; i += 1) {
    const sentence = sentences[i];
    current.push(sentence);
    currentLen += sentence.length;

    const isLast = i === sentences.length - 1;
    if (currentLen >= TARGET_CHARS || isLast) {
      const chunkStr = flush();
      if (chunkStr) {
        const charStart = normalized.indexOf(sentence.slice(0, 20), searchFrom) >= 0
          ? findChunkStart(normalized, chunkStr, searchFrom)
          : charCursor;
        const charEnd = charStart + chunkStr.length;
        chunks.push({ text: chunkStr, charStart, charEnd });
        searchFrom = Math.max(charStart, charEnd - OVERLAP_CHARS);
        charCursor = charEnd;
      }

      // Build overlap: carry trailing sentences worth ~OVERLAP_TOKENS chars
      // into the next chunk so retrieval near a boundary still has context.
      let overlapLen = 0;
      const overlapSentences = [];
      for (let j = current.length - 1; j >= 0 && overlapLen < OVERLAP_CHARS; j -= 1) {
        overlapSentences.unshift(current[j]);
        overlapLen += current[j].length;
      }
      current = isLast ? [] : overlapSentences;
      currentLen = current.reduce((sum, s) => sum + s.length, 0);
    }
  }

  return chunks.map((c, idx) => ({ ...c, chunkIndex: idx }));
}

function findChunkStart(haystack, chunkStr, searchFrom) {
  const probe = chunkStr.slice(0, Math.min(30, chunkStr.length));
  const idx = haystack.indexOf(probe, searchFrom);
  return idx >= 0 ? idx : searchFrom;
}

module.exports = { extractText, chunkText, TARGET_TOKENS, OVERLAP_TOKENS };
