import { env } from './config/env.js';
import { connectDB } from './db/connect.js';
import { createApp } from './app.js';

async function main() {
  await connectDB();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`DocuMitra backend listening on http://localhost:${env.PORT}`);
    console.log(`MongoDB: connected | VectorStore: ${env.VECTOR_STORE_PROVIDER} | Embeddings: ${env.EMBEDDING_PROVIDER}`);
  });
}

main().catch((err) => {
  console.error('Failed to start backend:', err instanceof Error ? err.message : err);
  process.exit(1);
});
