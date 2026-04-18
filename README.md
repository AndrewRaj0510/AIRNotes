# AIRNotes

An AI-powered intelligent document processor and study assistant. Chat with an AI, analyze documents, and manage conversations — all running locally with your own LLM.

## Features

- **Multi-turn chat** with persistent conversation history
- **Streaming responses** via Server-Sent Events for real-time output
- **Smart auto-naming** of conversations from message content
- **File upload** support with metadata tracking
- **Two thinking modes** — Normal (fast) and Thinking (deep reasoning)
- **Dark mode** support
- **Animated WebGL backgrounds**

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | Next.js 16, React 18, TypeScript, Tailwind CSS |
| Backend | FastAPI, Python, PostgreSQL |
| AI | Ollama (local LLM inference), Qwen model |

## Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [Python](https://python.org/) 3.10+
- [PostgreSQL](https://postgresql.org/) running locally
- [Ollama](https://ollama.ai/) installed and running

## Setup

### 1. Clone & configure

```bash
git clone <repo-url>
cd AIRNotes
```

Create a `.env` file in the `backend/` directory:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/airnotes
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen3.5:397b-cloud
```

### 2. Pull the AI model

```bash
ollama pull qwen3.5:397b-cloud
```

### 3. Start the backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 4. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
AIRNotes/
├── frontend/               # Next.js application
│   ├── app/
│   │   ├── page.tsx        # Landing page
│   │   └── try/page.tsx    # Chat interface
│   └── components/         # React components
├── backend/                # FastAPI application
│   ├── main.py             # Server entry point
│   ├── database.py         # PostgreSQL schema & connection
│   ├── llm.py              # Ollama integration
│   ├── config.py           # Environment configuration
│   └── routers/
│       ├── conversations.py # Chat CRUD & messaging
│       └── uploads.py       # File upload management
└── README.md
```

## API

The backend runs at `http://localhost:8000`. Key endpoints:

- `GET /conversations` — list all conversations
- `POST /conversations` — create a new conversation
- `POST /conversations/{id}/messages` — send a message (streaming)
- `POST /uploads` — upload a file

Interactive API docs available at `http://localhost:8000/docs`.
