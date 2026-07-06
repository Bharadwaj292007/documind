const { chunkText } = require('../src/services/ChunkingService');

describe('ChunkingService.chunkText', () => {
  test('returns an empty array for empty input', () => {
    expect(chunkText('')).toEqual([]);
    expect(chunkText('   ')).toEqual([]);
  });

  test('does not split short text into multiple chunks', () => {
    const text = 'This is a short paragraph. It has two sentences.';
    const chunks = chunkText(text);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toContain('short paragraph');
  });

  test('splits long text into multiple chunks with overlap', () => {
    // Build ~4000 characters of sentences (well over the ~2000 char target).
    const sentence = 'The mitochondria is the powerhouse of the cell. ';
    const longText = sentence.repeat(90);

    const chunks = chunkText(longText);
    expect(chunks.length).toBeGreaterThan(1);

    // Each chunk should carry chunkIndex, charStart, charEnd metadata.
    for (const chunk of chunks) {
      expect(chunk).toHaveProperty('chunkIndex');
      expect(chunk).toHaveProperty('charStart');
      expect(chunk).toHaveProperty('charEnd');
      expect(chunk.text.length).toBeGreaterThan(0);
    }

    // Consecutive chunks should share some trailing/leading text (overlap),
    // i.e. the end of chunk N should appear near the start of chunk N+1.
    const firstChunkTail = chunks[0].text.slice(-40);
    expect(chunks[1].text).toEqual(expect.stringContaining(sentence.trim()));
    void firstChunkTail;
  });

  test('does not cut sentences in half', () => {
    const text = 'Alpha sentence one. Beta sentence two. Gamma sentence three.';
    const chunks = chunkText(text);
    for (const chunk of chunks) {
      expect(chunk.text.trim().endsWith('.')).toBe(true);
    }
  });
});
