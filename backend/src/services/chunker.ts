export interface ChunkOptions {
  chunkSize?: number;
  overlap?: number;
}

export function cleanText(input: string): string {
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function chunkText(rawText: string, options: ChunkOptions = {}): string[] {
  const chunkSize = options.chunkSize ?? 800;
  const overlap = Math.min(options.overlap ?? 120, Math.floor(chunkSize / 2));

  const text = cleanText(rawText);
  if (!text) return [];
  if (text.length <= chunkSize) return [text];

  const sentences = text.match(/[^.!?\n]+[.!?\n]+|[^.!?\n]+$/g) ?? [text];
  const chunks: string[] = [];
  let current = '';

  const pushCurrent = () => {
    const trimmed = current.trim();
    if (trimmed) chunks.push(trimmed);
  };

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (sentence.length > chunkSize) {
      if (current.trim()) {
        pushCurrent();
        current = '';
      }
      let start = 0;
      while (start < sentence.length) {
        const end = Math.min(start + chunkSize, sentence.length);
        chunks.push(sentence.slice(start, end).trim());
        if (end === sentence.length) break;
        start = Math.max(0, end - overlap);
      }
      continue;
    }

    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length <= chunkSize) {
      current = candidate;
    } else {
      pushCurrent();
      const tail = current.slice(Math.max(0, current.length - overlap)).trim();
      current = tail ? `${tail} ${sentence}` : sentence;
      if (current.length > chunkSize) {
        current = sentence;
      }
    }
  }

  pushCurrent();
  return chunks;
}
