# DocuMitra

> **Turn your documents into instant, cited answers.**  
> A full-stack, colorful AI document assistant built with **RAG (Retrieval-Augmented Generation)**, **MongoDB**, **Groq LLM**, and **JWT Authentication**.

![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Groq](https://img.shields.io/badge/LLM-Groq-F55036)
![Deploy](https://img.shields.io/badge/Deploy-Render%20%2B%20Vercel-7C3AED)

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [System Architecture](#system-architecture)
4. [Workflows](#workflows)
   - [Authentication Flow](#authentication-flow)
   - [Document Ingestion Pipeline](#document-ingestion-pipeline)
   - [Hybrid RAG + General Chat Flow](#hybrid-rag--general-chat-flow)
5. [Design System & UI](#design-system--ui)
6. [Tech Stack](#tech-stack)
7. [Folder Structure](#folder-structure)
8. [API Reference](#api-reference)
9. [Local Setup](#local-setup)
10. [Deployment Guide (Render + Vercel)](#deployment-guide-render--vercel)
11. [Security Decisions](#security-decisions)

---

## Overview

**DocuMitra** lets users create a private account, upload **PDF, TXT, Markdown, plain text, or public web URLs**, and chat naturally with their knowledge base. Every user's documents, vector chunks, and conversation history are isolated by `userId` and persist across sessions.

Unlike rigid document-only bots, DocuMitra operates in **hybrid mode**:
- When a question relates to your uploaded documents, it retrieves the most relevant chunks and streams cited answers (`[1]`, `[2]`).
- When you ask a general question or greeting, Groq responds directly and professionally without attaching irrelevant sources.

---

## Features

- **Account Authentication**: Pure-JS `bcryptjs` password hashing + JWT Bearer authentication (works smoothly cross-origin between Vercel & Render).
- **Multi-Source Ingestion**: Drag-and-drop **PDF**, **TXT**, **MD**, **URL** scraping (with SSRF protection), or **raw text**.
- **Sentence-Aware Chunking**: Splits text into overlapping ~800-character chunks (120 overlap) for high recall.
- **Pluggable Vector Search**:
  - `cosine` — Zero-credential in-process cosine similarity over MongoDB chunks (default for Render free tier).
  - `qdrant` — Optional local Docker Qdrant (`docker compose up -d`) or Qdrant Cloud with automatic cosine fallback.
- **Streaming SSE Chat**: Real-time token streaming from Groq with inline `[1]` source badges and collapsible source previews with similarity scores.
- **Per-User Persistence**: All documents, embeddings, and messages are stored in MongoDB and isolated per user.
- **Vibrant 3D Light UI**: Animated ambient gradient orbs, 3D floating emblems, perspective-tilt cards, typing dots, and dark/light theme toggle.

---

## System Architecture

```mermaid
flowchart LR
  User["User Browser"] -->|HTTPS| FE["Frontend (React + Vite + Tailwind)<br/>Vercel"]
  FE -->|REST + SSE + Bearer JWT| BE["Backend API (Express + TypeScript)<br/>Render"]
  BE --> Auth["Auth Middleware<br/>(bcryptjs + JWT)"]
  BE --> Ingest["Ingestion Service<br/>(pdf-parse + cheerio + chunker)"]
  BE --> Emb["Embedding Provider<br/>(hash / Transformers.js)"]
  BE --> VS["Vector Store Interface<br/>(Cosine / Qdrant)"]
  BE --> Groq["Groq LLM API<br/>(openai/gpt-oss-20b)"]
  BE --> Mongo[("MongoDB Atlas<br/>Users • Docs • Chunks • Messages")]
  VS -.->|Optional Docker| Qdrant[("Qdrant Vector DB<br/>localhost:6333")]
```

---

## Workflows

### Authentication Flow

```mermaid
sequenceDiagram
  actor U as User
  participant FE as React Frontend
  participant BE as Express Backend
  participant DB as MongoDB

  U->>FE: Sign up / Sign in
  FE->>BE: POST /api/auth/signup or /login
  BE->>DB: Hash / verify password (bcryptjs)
  DB-->>BE: User record
  BE-->>FE: { token (JWT), user }
  FE->>FE: Save JWT in localStorage
  FE->>BE: Subsequent requests with Authorization: Bearer <token>
  BE-->>FE: Scoped data for req.user.id
```

### Document Ingestion Pipeline

```mermaid
flowchart TD
  A["Upload PDF / TXT / MD / URL / Text"] --> B["Create Document (status: processing)"]
  B --> C["Background Job (setImmediate)"]
  C --> D["Extract Text (pdf-parse / cheerio + SSRF guard)"]
  D --> E["Clean & Chunk (~800 chars, 120 overlap)"]
  E --> F["Embed Chunks in Batches"]
  F --> G["Save Chunks to MongoDB (+ sync Qdrant if enabled)"]
  G --> H{"Success?"}
  H -->|Yes| I["Update status: ready + chunkCount"]
  H -->|No| J["Update status: failed + error message"]
```

### Hybrid RAG + General Chat Flow

```mermaid
flowchart TD
  Q["User Question"] --> G{"Simple Greeting?"}
  G -->|Yes| L["Stream Groq Reply (no sources attached)"]
  G -->|No| E["Embed Question & Search User's Vectors"]
  E --> C{"Relevant Chunks Found?"}
  C -->|Yes| R["Attach Top Chunks + Document List"]
  C -->|No| M["Send Document List + General Knowledge Prompt"]
  R --> S["Stream SSE Tokens + Inline [1] Citations"]
  M --> S
  L --> P["Persist Message in MongoDB"]
  S --> P
```

---

## Design System & UI

- **Landing Page** (`frontend/src/components/LandingPage.tsx`):
  - Soft pastel gradient backdrop (`#fdf4ff → #f0f7ff → #ecfeff`) with drifting ambient blur orbs.
  - 3D floating workflow card featuring **4 icon tiles (`PDF`, `Docs`, `URLs`, `Notes`)**, a glowing DocuMitra emblem, and **Private • Cited • Saved** badge.
  - Perspective-tilt feature cards (`card-3d`) and a 3-step *How DocuMitra works* section.
- **Auth View** (`frontend/src/components/AuthView.tsx`): Frosted-glass Sign Up / Sign In card with inline validation.
- **Chat Workspace** (`frontend/src/App.tsx`):
  - Collapsible knowledge sidebar with `File / URL / Text` tabs, drag-and-drop zone, status badges, and live DB/LLM health footer.
  - Smooth fade-up message animations, gradient typing bounce dots, safe markdown rendering (`**bold**`, `*italic*`, `` `code` ``, bullet lists, `[1]` badges), copy button, and dark/light mode toggle.

---

## Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend** | React 18, Vite 6, TypeScript, Tailwind CSS, Lucide Icons | Fast SPA, 3D animations, responsive UI |
| **Backend** | Node.js 20+, Express 4, TypeScript, Zod, Helmet, CORS | REST & SSE streaming API |
| **Database** | MongoDB Atlas + Mongoose 8 | Users, documents, vector chunks, messages |
| **Vector Search** | Built-in Cosine Similarity (default) / Qdrant (optional) | Semantic/keyword chunk retrieval |
| **LLM** | Groq SDK (`openai/gpt-oss-20b`) | Fast streaming AI responses |
| **Auth** | `bcryptjs` + `jsonwebtoken` | Secure password hashing & stateless JWT |
| **Parsing** | `pdf-parse`, `cheerio`, `multer` | PDF, HTML URL, and file ingestion |
| **Hosting** | Render (backend), Vercel (frontend), Docker (optional Qdrant) | Zero-ops cloud deployment |

---

## Folder Structure

```text
documitra/
├── backend/
│   ├── src/
│   │   ├── config/env.ts          # Zod-validated environment config
│   │   ├── db/connect.ts          # MongoDB connection manager
│   │   ├── middleware/
│   │   │   ├── auth.ts            # Bearer JWT verification
│   │   │   └── errorHandler.ts    # Centralized error formatting
│   │   ├── models/index.ts        # User, Document, Chunk, Message schemas
│   │   ├── routes/
│   │   │   ├── auth.ts            # /api/auth/signup, /login, /me
│   │   │   ├── documents.ts       # /api/documents (GET, POST, DELETE)
│   │   │   └── chat.ts            # /api/chat (SSE), /api/messages
│   │   ├── services/
│   │   │   ├── chunker.ts         # Sentence-aware text chunker
│   │   │   ├── embeddings.ts      # Hash / Transformers.js providers
│   │   │   ├── extractor.ts       # PDF & URL text extraction
│   │   │   ├── groq.ts            # Groq streaming client
│   │   │   ├── ingest.ts          # Background ingestion worker
│   │   │   ├── rag.ts             # Hybrid retrieval & prompt builder
│   │   │   ├── ssrf.ts            # Private IP / metadata URL blocker
│   │   │   └── vectorStore.ts     # Cosine & Qdrant vector stores
│   │   ├── app.ts                 # Express app & /api/health
│   │   └── server.ts              # Server bootstrap
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AuthView.tsx       # Sign In / Sign Up UI
│   │   │   └── LandingPage.tsx    # Colorful 3D landing page
│   │   ├── lib/markdown.tsx       # Safe markdown & citation badge renderer
│   │   ├── App.tsx                # Auth routing & persistent chat workspace
│   │   ├── index.css              # Tailwind + 3D & keyframe animations
│   │   └── main.tsx               # React entry point
│   ├── index.html
│   ├── vercel.json                # SPA rewrite + security headers
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml             # Optional local Qdrant vector DB
├── render.yaml                    # Render Blueprint for backend
├── .env.example                   # Environment variable template
└── package.json                   # Root workspace scripts
```

---

## API Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns DB, vector store, and Groq configuration status |
| `POST` | `/api/auth/signup` | Public | Create user account and return JWT |
| `POST` | `/api/auth/login` | Public | Sign in and return JWT |
| `GET` | `/api/auth/me` | Bearer | Get current authenticated user |
| `GET` | `/api/documents` | Bearer | List current user's uploaded documents |
| `POST` | `/api/documents` | Bearer | Upload PDF/TXT/MD, ingest URL, or add raw text |
| `DELETE` | `/api/documents/:id` | Bearer | Delete document and its vector chunks |
| `GET` | `/api/messages` | Bearer | Fetch current user's persisted chat history |
| `DELETE` | `/api/messages` | Bearer | Clear current user's chat history |
| `POST` | `/api/chat` | Bearer | Stream SSE answer (`token`, `sources`, `done`, `error`) |

---

## Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/HardikMathur11/Documitra.git
cd Documitra

# 2. Configure environment variables
cp .env.example .env

# 3. Install workspace dependencies
npm install

# 4. (Optional) Start local Qdrant vector DB with Docker
docker compose up -d

# 5. Start backend & frontend in two terminals
npm run dev            # Backend: http://localhost:4000
npm run dev:frontend   # Frontend: http://localhost:5173
```

---

## Deployment Guide (Render + Vercel)

### 1. Backend on Render
1. Go to **Render → New → Web Service** (or **Blueprint** using `render.yaml`).
2. Select `HardikMathur11/Documitra` with **Root Directory**: `backend`.
3. Add environment variables (**Environment → Add from .env**):
   - `NODE_ENV=production`
   - `TRUST_PROXY=1`
   - `PORT=4000`
   - `MONGODB_URI=<your-atlas-uri>`
   - `JWT_SECRET=<strong-random-32+-char-secret>`
   - `GROQ_API_KEY=<your-groq-key>`
   - `GROQ_MODEL=openai/gpt-oss-20b`
   - `EMBEDDING_PROVIDER=hash`
   - `VECTOR_STORE_PROVIDER=cosine`
   - `WEB_ORIGIN=https://<your-vercel-domain>.vercel.app`
4. Deploy and copy your Render API URL.

### 2. Frontend on Vercel
1. Go to **Vercel → Add New → Project** → import `HardikMathur11/Documitra`.
2. Set **Root Directory** to `frontend`.
3. Add **one** environment variable:
   - `VITE_API_URL=https://<your-render-service>.onrender.com` *(no trailing slash)*
4. Deploy, then paste the Vercel URL into `WEB_ORIGIN` on Render.

---

## Security Decisions

- **No secrets in frontend**: `GROQ_API_KEY`, `MONGODB_URI`, and `JWT_SECRET` live strictly on the Render backend — never in `vercel.json` or committed to Git.
- **Tenant isolation**: Every database read, write, delete, and vector search filters by `userId`.
- **SSRF protection**: URL ingestion blocks localhost, private IPv4/IPv6 ranges, link-local/metadata endpoints, disables redirects, and enforces byte/timeout limits.
- **Prompt injection hygiene**: Retrieved document excerpts and user messages are wrapped in `<context_data>` and `<user_question>` blocks inside the user role, never interpolated into the system prompt.
- **HTTP security headers**: Enabled via `helmet` (backend) and `vercel.json` headers (frontend).

---

## License

Built by [Hardik Mathur](https://github.com/HardikMathur11). Feel free to explore, fork, and adapt.
