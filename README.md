# Varta Desk

Varta Desk is a multi-tenant RAG chatbot platform. Website owners sign up, upload documents (PDF, URL, or plain text), and embed a tiny (~5 KB) chat widget that answers **only** from those documents, cites numbered sources, says “I don’t know” when it lacks context, and tracks unanswered questions.

## Architecture

```mermaid
flowchart LR
  Host["Customer Website"] -->|"widget.js (~5 KB)"| API["apps/api (Express + Mongoose)"]
  Host -->|"iframe /embed"| Web["apps/web (React + Vite)"]
  Web -->|"SSE /api/widget/chat"| API
  API --> Mongo[("MongoDB")]
  API --> Emb["EmbeddingProvider (Transformers.js / hash)"]
  API --> Groq["Groq LLM (groq-sdk)"]
```

## 5-Command Setup

```bash
cp .env.example .env
npm install
npm run build --workspace=apps/widget
npm run dev
npm run dev:web
```

Optional seed (creates `demo@vartadesk.local` / `DemoPass123!` and a sample college placement cell bot):

```bash
npm run seed
```

Serve `demo-site/` on a different port to test cross-origin embedding:

```bash
npx serve demo-site -l 8080
```

## Embed Instructions

```html
<script
  src="https://YOUR_API_HOST/widget.js"
  data-bot="YOUR_BOT_KEY"
  data-embed="https://YOUR_WEB_HOST"
  defer
></script>
```

## Security Decisions
- **Passwords**: hashed with `bcrypt` (12 rounds).
- **Sessions**: owner JWT stored in `httpOnly`, `sameSite=lax` cookie (`secure` in production).
- **Tenant isolation**: every owner query filters by `bot.userId === req.user.id`.
- **Widget auth**: `POST /api/widget/session` validates the request `Origin` header against `bot.allowedDomains` and returns a short-lived signed widget JWT bound to `{ botId, visitorId, origin }`.
- **SSRF protection**: URL ingestion blocks private/internal/loopback/metadata IP ranges, disables redirects, and enforces timeouts and byte limits.
- **Prompt injection defense**: retrieved text and visitor free text are placed in `<context_data>` / `<visitor_question>` blocks inside the user message, never in the system prompt.
- **Rate limits & headers**: Helmet + per-IP and per-bot-key rate limiting + `app.set('trust proxy', 1)` in production.

## Evaluation Method
`docs/eval/questions.json` contains 30 questions (18 answerable from the sample placement cell documents, 12 that should be refused). Run:

```bash
npm run eval
```

It prints measured cosine similarity scores, match flags, and pass/fail counts directly from the live retrieval pipeline.

## Limitations
- Default vector search computes cosine similarity in Node over MongoDB `Chunk` documents. For large corpora (>50k chunks), implement `VectorStore` against Atlas Vector Search.
- Local Transformers.js embeddings (`@huggingface/transformers`) are loaded dynamically; install `@huggingface/transformers` when using `EMBEDDING_PROVIDER=local`, or set `EMBEDDING_PROVIDER=hash` for lightweight offline testing.

## Credits
Inspired by the iframe widget loader and safe markdown rendering patterns from **VartaAI-Bot-MERN**.
*Note: The original `VartaAI-Bot-MERN` repository was not present in the workspace; please verify its original license directly in its source repository before commercial redistribution.*
