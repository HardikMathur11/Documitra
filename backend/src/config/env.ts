import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: '../.env' });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/documitra'),
  JWT_SECRET: z.string().min(16).default('documitra-dev-secret-change-in-production-32'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  GROQ_API_KEY: z.string().default(''),
  GROQ_MODEL: z.string().default('openai/gpt-oss-20b'),

  EMBEDDING_PROVIDER: z.enum(['local', 'hash']).default('hash'),
  EMBEDDING_MODEL: z.string().default('Xenova/all-MiniLM-L6-v2'),
  VECTOR_STORE_PROVIDER: z.enum(['qdrant', 'cosine', 'atlas']).default('qdrant'),
  ATLAS_VECTOR_INDEX: z.string().default('chunk_embedding_index'),
  QDRANT_URL: z.string().default('http://127.0.0.1:6333'),
  QDRANT_API_KEY: z.string().default(''),
  QDRANT_COLLECTION: z.string().default('varta_chunks'),

  RAG_TOP_K: z.coerce.number().int().min(1).max(20).default(5),
  RAG_SCORE_THRESHOLD: z.coerce.number().min(0).max(1).default(0.15),
  RAG_CHUNK_SIZE: z.coerce.number().int().min(100).max(4000).default(800),
  RAG_CHUNK_OVERLAP: z.coerce.number().int().min(0).max(1000).default(120),
  MAX_PDF_SIZE_MB: z.coerce.number().int().min(1).max(50).default(10),
  MAX_URL_BYTES: z.coerce.number().int().min(10000).default(2_000_000),
  URL_FETCH_TIMEOUT_MS: z.coerce.number().int().min(1000).default(10_000),
});

export const env = envSchema.parse(process.env);
