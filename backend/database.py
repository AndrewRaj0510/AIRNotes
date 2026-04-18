"""
AIRNotes Backend — database setup (PostgreSQL via psycopg3)
"""
import psycopg
from config import DATABASE_URL


def get_connection() -> psycopg.Connection:
    conn = psycopg.connect(DATABASE_URL, row_factory=psycopg.rows.dict_row)
    return conn


def init_db() -> None:
    with get_connection() as conn:
        with conn.cursor() as cur:

            # Enable pgcrypto for gen_random_uuid() — harmless if already enabled
            cur.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto")

            # ── Conversations ──────────────────────────────────────────
            cur.execute("""
                CREATE TABLE IF NOT EXISTS conversations (
                    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    title       TEXT NOT NULL DEFAULT 'New Chat',
                    category    TEXT NOT NULL DEFAULT 'chat',
                    resume_text TEXT,
                    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
            """)
            # Safe migration for existing DBs — add columns if missing
            cur.execute("ALTER TABLE conversations ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'chat'")
            cur.execute("ALTER TABLE conversations ADD COLUMN IF NOT EXISTS resume_text TEXT")

            # ── Messages ───────────────────────────────────────────────
            cur.execute("""
                CREATE TABLE IF NOT EXISTS messages (
                    id              SERIAL PRIMARY KEY,
                    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
                    role            TEXT NOT NULL CHECK(role IN ('user','assistant','system')),
                    content         TEXT NOT NULL,
                    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
            """)

            # ── Uploads ────────────────────────────────────────────────
            cur.execute("""
                CREATE TABLE IF NOT EXISTS uploads (
                    id              SERIAL PRIMARY KEY,
                    conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
                    filename        TEXT NOT NULL,
                    stored_name     TEXT NOT NULL,
                    mime_type       TEXT,
                    size_bytes      INTEGER,
                    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
            """)

        conn.commit()
