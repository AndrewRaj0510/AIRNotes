"""
AIRNotes Backend — configuration
"""
import os
from dotenv import load_dotenv

load_dotenv()

OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL:    str = os.getenv("OLLAMA_MODEL",    "qwen3.5:397b-cloud")
UPLOAD_DIR:      str = os.getenv("UPLOAD_DIR",      "./uploads")
DATABASE_URL:    str = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:YOUR_PASSWORD@localhost:5432/airnotes"
)
