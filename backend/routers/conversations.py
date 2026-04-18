"""
AIRNotes Backend — conversation + chat router (PostgreSQL)

Endpoints:
  POST   /api/conversations                   → create conversation
  GET    /api/conversations                   → list conversations
  GET    /api/conversations/{id}              → get conversation + messages
  DELETE /api/conversations/{id}              → delete conversation
  GET    /api/conversations/{id}/messages     → list messages
  POST   /api/conversations/{id}/messages     → send a message (streaming SSE)
"""
import re
from typing import Optional, Generator

import psycopg
from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from database import get_connection
from llm import stream_chat

router = APIRouter(prefix="/api/conversations", tags=["conversations"])

# ── Dependency ────────────────────────────────────────────────────────────────

def _get_db() -> Generator[psycopg.Connection, None, None]:
    conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()

# ── Schemas ───────────────────────────────────────────────────────────────────

class CreateConversation(BaseModel):
    title: Optional[str] = "New Chat"

class SendMessage(BaseModel):
    content: str
    role:    str  = "user"
    stream:  bool = True

# ── Auto-naming helper ────────────────────────────────────────────────────────

_STOP_WORDS = {
    "a","an","the","is","it","in","on","at","to","for","of","and","or",
    "but","not","be","do","as","by","with","that","this","i","my","me",
    "you","we","can","how","what","when","where","why","who","will","use",
}

def _auto_title(text: str, max_words: int = 5) -> str:
    """Extract up to `max_words` meaningful keywords from the prompt."""
    words = re.findall(r"[a-zA-Z]{3,}", text.lower())
    keywords = [w for w in words if w not in _STOP_WORDS]
    chosen = keywords[:max_words] if keywords else words[:max_words]
    return " ".join(w.capitalize() for w in chosen) or "New Chat"

# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("", status_code=201)
def create_conversation(
    body: CreateConversation,
    db: psycopg.Connection = Depends(_get_db),
):
    with db.cursor() as cur:
        cur.execute(
            "INSERT INTO conversations (title) VALUES (%s) RETURNING id, title, created_at, updated_at",
            (body.title or "New Chat",),
        )
        row = cur.fetchone()
    db.commit()
    return {**row, "id": str(row["id"])}


@router.get("")
def list_conversations(
    category: Optional[str] = Query(None),
    db: psycopg.Connection = Depends(_get_db),
):
    with db.cursor() as cur:
        if category:
            cur.execute(
                "SELECT id, title, category, created_at, updated_at FROM conversations "
                "WHERE category = %s ORDER BY updated_at DESC",
                (category,),
            )
        else:
            cur.execute(
                "SELECT id, title, category, created_at, updated_at FROM conversations "
                "WHERE category = 'chat' ORDER BY updated_at DESC"
            )
        rows = cur.fetchall()
    return [{**r, "id": str(r["id"])} for r in rows]


@router.get("/{cid}")
def get_conversation(cid: str, db: psycopg.Connection = Depends(_get_db)):
    with db.cursor() as cur:
        cur.execute("SELECT * FROM conversations WHERE id = %s", (cid,))
        conv = cur.fetchone()
        if not conv:
            raise HTTPException(404, "Conversation not found")
        cur.execute(
            "SELECT role, content, created_at FROM messages WHERE conversation_id = %s ORDER BY id",
            (cid,),
        )
        messages = cur.fetchall()
    return {**conv, "id": str(conv["id"]), "messages": list(messages)}


@router.delete("/{cid}", status_code=204)
def delete_conversation(cid: str, db: psycopg.Connection = Depends(_get_db)):
    with db.cursor() as cur:
        cur.execute("DELETE FROM conversations WHERE id = %s", (cid,))
    db.commit()


@router.get("/{cid}/messages")
def list_messages(cid: str, db: psycopg.Connection = Depends(_get_db)):
    with db.cursor() as cur:
        cur.execute("SELECT id FROM conversations WHERE id = %s", (cid,))
        if not cur.fetchone():
            raise HTTPException(404, "Conversation not found")
        cur.execute(
            "SELECT role, content, created_at FROM messages WHERE conversation_id = %s ORDER BY id",
            (cid,),
        )
        rows = cur.fetchall()
    return list(rows)


@router.post("/{cid}/messages")
async def send_message(
    cid: str,
    body: SendMessage,
    db: psycopg.Connection = Depends(_get_db),
):
    # Verify conversation exists
    with db.cursor() as cur:
        cur.execute("SELECT id, title FROM conversations WHERE id = %s", (cid,))
        conv = cur.fetchone()
    if not conv:
        raise HTTPException(404, "Conversation not found")

    # Count existing messages to detect first message (for auto-naming)
    with db.cursor() as cur:
        cur.execute("SELECT COUNT(*) AS cnt FROM messages WHERE conversation_id = %s", (cid,))
        msg_count = cur.fetchone()["cnt"]

    # Persist user message
    with db.cursor() as cur:
        cur.execute(
            "INSERT INTO messages (conversation_id, role, content) VALUES (%s, %s, %s)",
            (cid, "user", body.content),
        )
        cur.execute(
            "UPDATE conversations SET updated_at = NOW() WHERE id = %s", (cid,)
        )
        # Auto-name on first message if title is still default
        if msg_count == 0 and conv["title"] in ("New Chat", None, ""):
            auto_title = _auto_title(body.content)
            cur.execute(
                "UPDATE conversations SET title = %s WHERE id = %s",
                (auto_title, cid),
            )
    db.commit()

    # Build full history for LLM
    with db.cursor() as cur:
        cur.execute(
            "SELECT role, content FROM messages WHERE conversation_id = %s ORDER BY id",
            (cid,),
        )
        history = cur.fetchall()
    messages = [{"role": r["role"], "content": r["content"]} for r in history]

    if body.stream:
        accumulated: list[str] = []

        async def _event_stream():
            async for chunk in stream_chat(messages):
                accumulated.append(chunk)
                yield f"data: {chunk}\n\n"
            # Persist assistant reply after stream ends
            full_reply = "".join(accumulated)
            conn2 = get_connection()
            with conn2.cursor() as cur2:
                cur2.execute(
                    "INSERT INTO messages (conversation_id, role, content) VALUES (%s, %s, %s)",
                    (cid, "assistant", full_reply),
                )
                cur2.execute(
                    "UPDATE conversations SET updated_at = NOW() WHERE id = %s", (cid,)
                )
            conn2.commit()
            conn2.close()
            yield "data: [DONE]\n\n"

        return StreamingResponse(_event_stream(), media_type="text/event-stream")

    else:
        from llm import simple_chat
        reply = await simple_chat(messages)
        with db.cursor() as cur:
            cur.execute(
                "INSERT INTO messages (conversation_id, role, content) VALUES (%s, %s, %s)",
                (cid, "assistant", reply),
            )
            cur.execute(
                "UPDATE conversations SET updated_at = NOW() WHERE id = %s", (cid,)
            )
        db.commit()
        return {"role": "assistant", "content": reply}
