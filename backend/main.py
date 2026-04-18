"""
AIRNotes Backend — FastAPI entry point

Run with:
    uvicorn main:app --reload --port 8000
"""
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import init_db
from config import UPLOAD_DIR
from routers.conversations import router as conv_router
from routers.uploads import router as upload_router
from routers.resume import router as resume_router

app = FastAPI(
    title="AIRNotes API",
    description="Backend for AIRNotes — PostgreSQL chat memory, file uploads, Ollama LLM.",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    init_db()

app.include_router(conv_router)
app.include_router(upload_router)
app.include_router(resume_router)

@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}
