import { env } from '../config/env.js';
import { Chunk, DocumentModel } from '../models/index.js';
import { chunkText } from './chunker.js';
import { getEmbeddingProvider } from './embeddings.js';
import { extractPdfText, extractUrlText } from './extractor.js';
import { vectorStore } from './vectorStore.js';

export type IngestJobInput =
  | { type: 'text'; text: string }
  | { type: 'pdf'; buffer: Buffer }
  | { type: 'url'; url: string };

export function enqueueIngestJob(userId: string, documentId: string, input: IngestJobInput): void {
  setImmediate(() => {
    void runIngestJob(userId, documentId, input);
  });
}

export async function runIngestJob(userId: string, documentId: string, input: IngestJobInput): Promise<void> {
  try {
    let text = '';
    if (input.type === 'text') {
      text = input.text;
    } else if (input.type === 'pdf') {
      text = await extractPdfText(input.buffer);
    } else if (input.type === 'url') {
      const result = await extractUrlText(input.url);
      text = result.text;
    }

    const pieces = chunkText(text, {
      chunkSize: env.RAG_CHUNK_SIZE,
      overlap: env.RAG_CHUNK_OVERLAP,
    });

    if (pieces.length === 0) {
      await DocumentModel.findByIdAndUpdate(documentId, {
        status: 'failed',
        error: 'No readable text could be extracted from this source',
      });
      return;
    }

    const embedder = getEmbeddingProvider();
    const batchSize = 16;
    const chunkDocs: Array<{
      userId: string;
      documentId: string;
      text: string;
      embedding: number[];
      position: number;
    }> = [];

    for (let i = 0; i < pieces.length; i += batchSize) {
      const batch = pieces.slice(i, i + batchSize);
      const embeddings = await embedder.embed(batch);
      batch.forEach((chunkStr, idx) => {
        chunkDocs.push({
          userId,
          documentId,
          text: chunkStr,
          embedding: embeddings[idx],
          position: i + idx,
        });
      });
    }

    await Chunk.deleteMany({ documentId });
    const inserted = await Chunk.insertMany(chunkDocs);

    if (vectorStore.upsert) {
      const doc = await DocumentModel.findById(documentId).select('title').lean();
      await vectorStore.upsert(
        inserted.map((c) => ({
          id: c._id.toString(),
          vector: c.embedding,
          userId,
          documentId,
          title: doc?.title ?? 'Document',
          text: c.text,
        }))
      );
    }

    await DocumentModel.findByIdAndUpdate(documentId, {
      status: 'ready',
      chunkCount: chunkDocs.length,
      error: undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Document ingestion failed';
    await DocumentModel.findByIdAndUpdate(documentId, {
      status: 'failed',
      error: message.slice(0, 500),
    });
  }
}
