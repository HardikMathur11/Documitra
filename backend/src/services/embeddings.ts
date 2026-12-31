import { env } from '../config/env.js';

export interface EmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>;
}

export class HashEmbeddingProvider implements EmbeddingProvider {
  private readonly dims = 128;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const vec = new Array<number>(this.dims).fill(0);
      const tokens = text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length > 1);

      for (const token of tokens) {
        let h = 2166136261;
        for (let i = 0; i < token.length; i++) {
          h ^= token.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        const idx = Math.abs(h) % this.dims;
        vec[idx] += 1;
      }

      const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
      if (norm > 0) {
        for (let i = 0; i < vec.length; i++) vec[i] /= norm;
      }
      return vec;
    });
  }
}

export class TransformersEmbeddingProvider implements EmbeddingProvider {
  private extractorPromise: Promise<unknown> | null = null;

  private async getExtractor() {
    if (!this.extractorPromise) {
      const pkg = '@huggingface/transformers';
      const mod = (await import(pkg)) as {
        pipeline: (task: string, model: string) => Promise<unknown>;
      };
      this.extractorPromise = mod.pipeline('feature-extraction', env.EMBEDDING_MODEL);
    }
    return this.extractorPromise as Promise<
      (inputs: string[], opts: { pooling: string; normalize: boolean }) => Promise<{ tolist: () => number[][] }>
    >;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const extractor = await this.getExtractor();
    const out = await extractor(texts, { pooling: 'mean', normalize: true });
    return out.tolist();
  }
}

let cachedProvider: EmbeddingProvider | null = null;

export function getEmbeddingProvider(): EmbeddingProvider {
  if (cachedProvider) return cachedProvider;
  cachedProvider =
    env.EMBEDDING_PROVIDER === 'hash'
      ? new HashEmbeddingProvider()
      : new TransformersEmbeddingProvider();
  return cachedProvider;
}
