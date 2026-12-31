import crypto from 'crypto';
import { env } from '../config/env.js';
import { Chunk, DocumentModel } from '../models/index.js';

export interface SearchResult {
  chunkId: string;
  documentId: string;
  title: string;
  text: string;
  score: number;
}

export interface VectorStore {
  upsert?(points: Array<{ id: string; vector: number[]; userId: string; documentId: string; title: string; text: string }>): Promise<void>;
  deleteByDocument?(documentId: string): Promise<void>;
  search(userId: string, queryEmbedding: number[], topK: number): Promise<SearchResult[]>;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export class MongoCosineVectorStore implements VectorStore {
  async search(userId: string, queryEmbedding: number[], topK: number): Promise<SearchResult[]> {
    const chunks = await Chunk.find({ userId }).select('documentId text embedding').lean();
    if (chunks.length === 0) return [];

    const scored = chunks
      .map((c) => ({
        chunkId: c._id.toString(),
        documentId: c.documentId.toString(),
        text: c.text,
        score: cosineSimilarity(queryEmbedding, c.embedding),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    const docIds = [...new Set(scored.map((s) => s.documentId))];
    const docs = await DocumentModel.find({ _id: { $in: docIds } })
      .select('title')
      .lean();
    const titleMap = new Map(docs.map((d) => [d._id.toString(), d.title]));

    return scored.map((s) => ({
      ...s,
      title: titleMap.get(s.documentId) ?? 'Document',
    }));
  }
}

/**
 * Qdrant VectorStore using Qdrant's lightweight HTTP REST API (zero extra dependencies).
 * Works with local Docker (`docker compose up -d qdrant`) or Qdrant Cloud.
 * Automatically falls back to MongoCosineVectorStore if Qdrant is unreachable.
 */
export class QdrantVectorStore implements VectorStore {
  private readonly fallback = new MongoCosineVectorStore();
  private collectionReady = false;

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (env.QDRANT_API_KEY) h['api-key'] = env.QDRANT_API_KEY;
    return h;
  }

  private toUuid(id: string): string {
    const hex = crypto.createHash('md5').update(id).digest('hex');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  }

  private async ensureCollection(dim: number): Promise<void> {
    if (this.collectionReady) return;
    const base = env.QDRANT_URL.replace(/\/$/, '');
    const check = await fetch(`${base}/collections/${env.QDRANT_COLLECTION}`, {
      headers: this.headers(),
    });
    if (check.ok) {
      this.collectionReady = true;
      return;
    }
    const create = await fetch(`${base}/collections/${env.QDRANT_COLLECTION}`, {
      method: 'PUT',
      headers: this.headers(),
      body: JSON.stringify({
        vectors: { size: dim, distance: 'Cosine' },
      }),
    });
    if (create.ok) this.collectionReady = true;
  }

  async upsert(
    points: Array<{ id: string; vector: number[]; userId: string; documentId: string; title: string; text: string }>
  ): Promise<void> {
    if (points.length === 0) return;
    try {
      await this.ensureCollection(points[0].vector.length);
      const base = env.QDRANT_URL.replace(/\/$/, '');
      await fetch(`${base}/collections/${env.QDRANT_COLLECTION}/points?wait=true`, {
        method: 'PUT',
        headers: this.headers(),
        body: JSON.stringify({
          points: points.map((p) => ({
            id: this.toUuid(p.id),
            vector: p.vector,
            payload: { chunkId: p.id, userId: p.userId, documentId: p.documentId, title: p.title, text: p.text },
          })),
        }),
      });
    } catch {
      // Qdrant optional when offline; Mongo chunks remain stored as fallback
    }
  }

  async deleteByDocument(documentId: string): Promise<void> {
    try {
      const base = env.QDRANT_URL.replace(/\/$/, '');
      await fetch(`${base}/collections/${env.QDRANT_COLLECTION}/points/delete?wait=true`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          filter: {
            must: [{ key: 'documentId', match: { value: documentId } }],
          },
        }),
      });
    } catch {
      // ignore if offline
    }
  }

  async search(userId: string, queryEmbedding: number[], topK: number): Promise<SearchResult[]> {
    try {
      await this.ensureCollection(queryEmbedding.length);
      const base = env.QDRANT_URL.replace(/\/$/, '');
      const res = await fetch(`${base}/collections/${env.QDRANT_COLLECTION}/points/search`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          vector: queryEmbedding,
          limit: topK,
          with_payload: true,
          filter: {
            must: [{ key: 'userId', match: { value: userId } }],
          },
        }),
      });
      if (!res.ok) return await this.fallback.search(userId, queryEmbedding, topK);

      const data = (await res.json()) as {
        result?: Array<{
          score: number;
          payload?: { chunkId?: string; documentId?: string; title?: string; text?: string };
        }>;
      };
      const items = data.result ?? [];
      if (items.length === 0) return await this.fallback.search(userId, queryEmbedding, topK);

      return items.map((item) => ({
        chunkId: item.payload?.chunkId ?? '',
        documentId: item.payload?.documentId ?? '',
        title: item.payload?.title ?? 'Document',
        text: item.payload?.text ?? '',
        score: item.score,
      }));
    } catch {
      return await this.fallback.search(userId, queryEmbedding, topK);
    }
  }
}

export const vectorStore: VectorStore =
  env.VECTOR_STORE_PROVIDER === 'qdrant' ? new QdrantVectorStore() : new MongoCosineVectorStore();
