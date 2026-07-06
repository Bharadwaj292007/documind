# DocuMind

An AI research assistant that lets you upload documents (PDF/TXT/DOCX) and chat with an AI that answers **only from the content of those documents**, with inline citations linking back to the exact source chunk.

This is a real Retrieval-Augmented Generation (RAG) pipeline — documents are chunked, embedded, and stored as vectors, and every chat turn does a genuine similarity search before calling the LLM. Nothing is stuffed wholesale into the prompt.

---

## Architecture

```
                                UPLOAD PATH
┌──────────┐   multipart    ┌───────────┐   enqueue job    ┌─────────────┐
│  Browser │ ─────────────▶ │  Express  │ ────────────────▶│   BullMQ    │
│ (React)  │                │    API    │                   │   (Redis)   │
└──────────┘                └─────┬─────┘                   └──────┬──────┘
                                   │ Document{status:processing}     │
                                   ▼                                  ▼
                             ┌───────────┐                    ┌──────────────┐
                             │  MongoDB  │ ◀───chunks+vectors──│    Worker    │
                             │           │                     │ extract →    │
                             └───────────┘                     │ chunk →      │
                                   ▲                            │ embed →     │
                                   │ status: ready               │ store       │
                                   └───────────socket.io─────────┘

                                 QUERY PATH
┌──────────┐  "how does X   ┌───────────┐  embed query   ┌────────────────┐
│  Browser │  work?"  ────▶ │  Express  │ ─────────────▶ │ EmbeddingService│
│ (React)  │                │    API    │                │   (OpenAI)      │
└────┬─────┘                └─────┬─────┘                └────────┬────────┘
     │ ◀── streamed tokens        │                                │ vector
     │     over socket.io         ▼                                ▼
     │                     ┌──────────────┐   top-k chunks  ┌─────────────┐
     │                     │VectorSearch  │ ◀──────────────▶│   MongoDB   │
     │                     │  Service     │                 │  (chunks)   │
     │                     └──────┬───────┘                 └─────────────┘
     │                            │ context + history
     │                            ▼
     │                     ┌──────────────┐
     └── chat:token ────── │  LLMService  │
         chat:done         │  (Anthropic) │
                            └──────────────┘
```

**Stack:** React + Vite + Tailwind (frontend) · Node/Express + MongoDB + Redis/BullMQ + Socket.io (backend) · Anthropic Claude for chat · OpenAI embeddings for vectors · Docker Compose for local orchestration.

---

## Setup

### Option A — Docker Compose (recommended)

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# edit backend/.env and fill in ANTHROPIC_API_KEY and OPENAI_API_KEY at minimum

docker-compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:4000
- MongoDB and Redis run as their own containers; a separate `worker` container consumes the BullMQ queue.

### Option B — Local (no Docker)

You'll need MongoDB and Redis running locally (or point `MONGO_URI`/`REDIS_URL` at hosted instances).

```bash
# Backend
cd backend
cp .env.example .env   # fill in secrets
npm install
npm run dev             # starts the API on :4000
npm run worker          # in a second terminal — starts the BullMQ worker

# Frontend
cd frontend
cp .env.example .env
npm install
npm run dev              # starts Vite on :5173
```

### Running tests

```bash
cd backend
npm test
```

Tests use `mongodb-memory-server` (no real Mongo needed) and mock both the embeddings and LLM calls, so they run offline and deterministically.

---

## Environment variables

All variables live in `backend/.env` (see `backend/.env.example`) and `frontend/.env` (see `frontend/.env.example`).

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `MONGO_USE_ATLAS_VECTOR_SEARCH` | `true` to use a native Atlas `$vectorSearch` index; `false` (default) falls back to computing cosine similarity in Node, which works against any MongoDB instance including the local Docker container |
| `REDIS_URL` | Redis connection string used by BullMQ |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | Signing secrets for access/refresh tokens — change these before deploying anywhere real |
| `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | Token lifetimes (default 15m / 7d) |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` | Used for chat completion/streaming |
| `OPENAI_API_KEY` / `OPENAI_EMBEDDING_MODEL` | Used only for embeddings — Anthropic has no public embeddings endpoint, so `text-embedding-3-small` generates the vectors that get stored and searched |
| `UPLOAD_DIR` / `MAX_UPLOAD_MB` | Local disk storage location and upload size cap |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | Per-user request rate limiting |
| `VITE_API_URL` (frontend) | Where the frontend points its API/socket calls |

---

## The RAG pipeline, in plain English

**Ingestion (background job, not the request handler):**
1. When you upload a file, the API just saves it and drops a job on a BullMQ queue — it does **not** process the file inline, so uploads stay fast even for large PDFs.
2. A worker process picks up the job, extracts raw text (`pdf-parse` for PDFs, `mammoth` for DOCX).
3. The text is split into ~500-token chunks with ~100-token overlap. The chunker respects paragraph and sentence boundaries rather than cutting blindly by character count, and each chunk carries the tail of the previous one so that context isn't lost right at a chunk boundary.
4. Each chunk is embedded (OpenAI `text-embedding-3-small`, 1536 dimensions) and stored in MongoDB alongside its source document, page, and character offsets.
5. The document flips to `ready`, and the frontend hears about it instantly over a Socket.io `document:status` event (with an HTTP polling endpoint as a fallback).

**Query (every chat turn):**
1. Your question is embedded with the same model used for the chunks.
2. `VectorSearchService` finds the top-5 most similar chunks — via MongoDB Atlas's native `$vectorSearch` if you're on Atlas, or via cosine similarity computed in Node if you're running plain local MongoDB (the default for Docker Compose).
3. Those chunks, numbered `[1]`–`[5]`, are placed in the prompt along with an explicit instruction: answer only from this context, cite every claim, and say "the documents don't cover that" if the answer isn't in there.
4. The Anthropic API streams the response token-by-token over Socket.io, so you see the answer appear live instead of waiting for the whole thing.
5. Once the answer is complete, `[n]` markers in the text are parsed back into structured citation objects (which chunk, which document, which page) and stored with the message — that's what powers the clickable citation panel in the UI.

**Why this matters (vs. just pasting the whole document into the prompt):** it scales past the context window, it's cheaper per query since only relevant chunks are sent, and it lets you point at exactly which sentence in which document backed a given claim.

---

## Known limitations & possible future improvements

- **PDF page numbers aren't attributed per chunk.** `pdf-parse` returns the full document as one text blob rather than per-page text, so citations currently point to a document, not a specific page, for PDFs. A page-aware extractor (or re-parsing with a page-boundary-preserving library) would close this gap.
- **The local cosine-similarity fallback loads all of a workspace's chunks into memory to score them.** Fine for a portfolio-scale project; would need Atlas Vector Search (or another ANN index) for large corpora.
- **No S3/object storage integration yet.** `StorageService` is written as a swappable interface specifically so a cloud-storage implementation can be dropped in without touching the rest of the app, but only the local-disk implementation exists today.
- **Rate limiting is in-memory per API instance.** Fine for a single backend container; a multi-instance deployment would want a Redis-backed rate limiter instead.
- **Usage/cost figures are estimates**, not tied to your actual Anthropic/OpenAI billing.
- **No support for scanned/image-only PDFs** (no OCR step).
- Real-time presence is intentionally simple (a viewer count + list of emails per workspace); it doesn't show cursor positions or typing indicators.

---

## Definition of done checklist

- [x] `docker-compose up` brings up frontend, backend, worker, mongo, and redis
- [x] Register → log in → create workspace → upload a document → watch status flip to "ready" → ask a question → get a streamed, cited answer → see it in usage stats
- [x] 20 backend tests across auth, workspace CRUD, upload validation, chunking, and the chat endpoint (mocked LLM)
- [x] No hardcoded secrets — everything required is in `.env.example`
