"""
AIRNotes Backend — resume analysis router

Endpoints:
  POST /api/resume/analyze            → upload resume + optional question,
                                         creates a conversation, streams first reply
  POST /api/resume/{cid}/messages     → follow-up question against an existing
                                         resume conversation (no re-upload needed)
"""
import io
import os
import re
from typing import Optional, Generator

import psycopg
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from database import get_connection
from llm import stream_chat

router = APIRouter(prefix="/api/resume", tags=["resume"])

RESUME_SYSTEM_PROMPT = """You are an expert career coach and resume analyst with deep knowledge of hiring practices across many industries. When given a resume, you provide a structured, honest, and actionable analysis covering:

1. **Strengths** – what stands out positively to recruiters
2. **Areas of Expertise** – core skills and domain knowledge demonstrated
3. **Areas to Improve** – specific, constructive suggestions
4. **Best-Fit Job Roles** – roles this person is well-suited for
5. **Likelihood of Hearing Back** – which roles are most realistic given their profile, and why

Be specific, use bullet points where helpful, and keep a professional but encouraging tone. Format your response in clear markdown."""


def _get_db() -> Generator[psycopg.Connection, None, None]:
    conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()


def _extract_text(filename: str, content: bytes) -> str:
    ext = os.path.splitext(filename or "")[-1].lower()

    if ext == ".pdf":
        try:
            import PyPDF2
            reader = PyPDF2.PdfReader(io.BytesIO(content))
            return "\n".join(
                page.extract_text() or "" for page in reader.pages
            ).strip()
        except Exception as e:
            raise HTTPException(422, f"Could not parse PDF: {e}")

    if ext in (".docx", ".doc"):
        try:
            import docx
            doc = docx.Document(io.BytesIO(content))
            return "\n".join(p.text for p in doc.paragraphs).strip()
        except Exception as e:
            raise HTTPException(422, f"Could not parse DOCX: {e}")

    try:
        return content.decode("utf-8", errors="replace").strip()
    except Exception as e:
        raise HTTPException(422, f"Could not read file as text: {e}")


def _derive_title(filename: str) -> str:
    """Turn 'john_doe_resume.pdf' → 'John Doe Resume'."""
    base = os.path.splitext(filename or "resume")[0]
    words = re.split(r"[\s_\-]+", base)
    title = " ".join(w.capitalize() for w in words if w)[:60]
    return title or "Resume Analysis"


class FollowUp(BaseModel):
    content: str


# ── Endpoints ────────────────────────────────────────────────────────────────

@router.post("/analyze")
async def analyze_resume(
    file: UploadFile = File(...),
    question: Optional[str] = Form(None),
):
    content = await file.read()
    if not content:
        raise HTTPException(400, "Uploaded file is empty")

    resume_text = _extract_text(file.filename or "resume.txt", content)
    if not resume_text:
        raise HTTPException(422, "Could not extract any text from the file")

    # Create conversation row, save resume text so follow-ups can reuse it
    title = _derive_title(file.filename or "Resume")
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO conversations (title, category, resume_text)
                   VALUES (%s, 'resume', %s) RETURNING id""",
                (title, resume_text),
            )
            cid = str(cur.fetchone()["id"])
        conn.commit()
    finally:
        conn.close()

    user_text = question.strip() if question and question.strip() else "Please give me a full analysis of my resume."

    # Persist the user-visible message (not the raw resume dump)
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO messages (conversation_id, role, content) VALUES (%s, 'user', %s)",
                (cid, user_text),
            )
        conn.commit()
    finally:
        conn.close()

    # Build LLM payload — system prompt + full resume text + user's question
    llm_user = f"Here is my resume:\n\n{resume_text}\n\n---\n\n{user_text}"
    messages = [
        {"role": "system", "content": RESUME_SYSTEM_PROMPT},
        {"role": "user",   "content": llm_user},
    ]

    async def _event_stream():
        accumulated: list[str] = []
        # Send the conversation id first so the frontend can store it
        yield f"data: [CID]{cid}\n\n"
        async for chunk in stream_chat(messages):
            accumulated.append(chunk)
            safe = chunk.replace("\n", "\\n")
            yield f"data: {safe}\n\n"
        # Persist assistant reply
        full_reply = "".join(accumulated)
        conn2 = get_connection()
        try:
            with conn2.cursor() as cur2:
                cur2.execute(
                    "INSERT INTO messages (conversation_id, role, content) VALUES (%s, 'assistant', %s)",
                    (cid, full_reply),
                )
                cur2.execute(
                    "UPDATE conversations SET updated_at = NOW() WHERE id = %s", (cid,)
                )
            conn2.commit()
        finally:
            conn2.close()
        yield "data: [DONE]\n\n"

    return StreamingResponse(_event_stream(), media_type="text/event-stream")


@router.post("/{cid}/messages")
async def resume_followup(
    cid: str,
    body: FollowUp,
    db: psycopg.Connection = Depends(_get_db),
):
    if not body.content.strip():
        raise HTTPException(400, "Message content is empty")

    # Load conversation + resume text
    with db.cursor() as cur:
        cur.execute(
            "SELECT id, category, resume_text FROM conversations WHERE id = %s", (cid,)
        )
        conv = cur.fetchone()
    if not conv:
        raise HTTPException(404, "Conversation not found")
    if conv["category"] != "resume":
        raise HTTPException(400, "Not a resume conversation")

    resume_text = conv["resume_text"] or ""

    # Load prior messages for context
    with db.cursor() as cur:
        cur.execute(
            "SELECT role, content FROM messages WHERE conversation_id = %s ORDER BY id",
            (cid,),
        )
        history = cur.fetchall()

    # Persist the user's new message
    with db.cursor() as cur:
        cur.execute(
            "INSERT INTO messages (conversation_id, role, content) VALUES (%s, 'user', %s)",
            (cid, body.content),
        )
    db.commit()

    # Rebuild the LLM payload: system prompt + resume context + full history + new question
    messages: list[dict] = [{"role": "system", "content": RESUME_SYSTEM_PROMPT}]
    if resume_text:
        messages.append({
            "role": "user",
            "content": f"Here is my resume for reference:\n\n{resume_text}",
        })
        messages.append({
            "role": "assistant",
            "content": "Got it — I have your resume and I'm ready to help.",
        })
    for m in history:
        messages.append({"role": m["role"], "content": m["content"]})
    messages.append({"role": "user", "content": body.content})

    async def _event_stream():
        accumulated: list[str] = []
        async for chunk in stream_chat(messages):
            accumulated.append(chunk)
            safe = chunk.replace("\n", "\\n")
            yield f"data: {safe}\n\n"
        full_reply = "".join(accumulated)
        conn2 = get_connection()
        try:
            with conn2.cursor() as cur2:
                cur2.execute(
                    "INSERT INTO messages (conversation_id, role, content) VALUES (%s, 'assistant', %s)",
                    (cid, full_reply),
                )
                cur2.execute(
                    "UPDATE conversations SET updated_at = NOW() WHERE id = %s", (cid,)
                )
            conn2.commit()
        finally:
            conn2.close()
        yield "data: [DONE]\n\n"

    return StreamingResponse(_event_stream(), media_type="text/event-stream")
