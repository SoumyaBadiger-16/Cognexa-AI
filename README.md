# NeuroFlow AI

Agentic document intelligence workspace built with MERN, JavaScript, and local/free AI.

## Structure

- `client/` contains the React 18 + Vite frontend.
- `server/` contains the Express API, repository layer, ingestion, retrieval, and agent workflow pipeline.

## Run

Install dependencies in each app:

```bash
cd server
npm install
npm run dev
```

```bash
cd client
npm install
npm run dev
```

Frontend: `http://localhost:5173`

Backend: `http://localhost:3001/api`

## Demo Login

- Email: `demo@neuroflow.ai`
- Password: `Password@123`

## Fallbacks

- If `MONGODB_URI` is empty or MongoDB fails to connect, the API uses the in-memory repository.
- If Ollama is unavailable, workflow stages return deterministic grounded fallback outputs.
- Embeddings are stored on `document_chunks.embedding`; no cloud vector database is required.
