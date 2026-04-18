"""
AIRNotes Backend — file / image upload router (PostgreSQL)

Endpoints:
  POST   /api/uploads                   → upload one or more files
  GET    /api/uploads                   → list uploads (filter by conversation_id)
  GET    /api/uploads/{id}/file         → serve a file
  DELETE /api/uploads/{id}              → delete file record + disk file
"""
import os
import uuid
import mimetypes
from typing import Optional, Generator

import psycopg
import aiofiles
from fastapi import APIRouter, UploadFile, File, HTTPException, Query, Depends
from fastapi.responses import FileResponse

from config import UPLOAD_DIR
from database import get_connection

router = APIRouter(prefix="/api/uploads", tags=["uploads"])
os.makedirs(UPLOAD_DIR, exist_ok=True)


def _get_db() -> Generator[psycopg.Connection, None, None]:
    conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()


@router.post("", status_code=201)
async def upload_files(
    conversation_id: Optional[str] = Query(None),
    files: list[UploadFile] = File(...),
    db: psycopg.Connection = Depends(_get_db),
):
    saved = []
    for file in files:
        ext = os.path.splitext(file.filename or "")[1]
        stored_name = f"{uuid.uuid4().hex}{ext}"
        dest = os.path.join(UPLOAD_DIR, stored_name)

        async with aiofiles.open(dest, "wb") as f:
            content = await file.read()
            await f.write(content)

        mime = file.content_type or mimetypes.guess_type(file.filename or "")[0]
        with db.cursor() as cur:
            cur.execute(
                """INSERT INTO uploads (conversation_id, filename, stored_name, mime_type, size_bytes)
                   VALUES (%s, %s, %s, %s, %s) RETURNING id""",
                (conversation_id, file.filename, stored_name, mime, len(content)),
            )
            new_id = cur.fetchone()["id"]
        saved.append({
            "id": new_id,
            "filename": file.filename,
            "stored_name": stored_name,
            "mime_type": mime,
            "size_bytes": len(content),
            "conversation_id": conversation_id,
        })

    db.commit()
    return saved


@router.get("")
def list_uploads(
    conversation_id: Optional[str] = Query(None),
    db: psycopg.Connection = Depends(_get_db),
):
    with db.cursor() as cur:
        if conversation_id:
            cur.execute(
                "SELECT * FROM uploads WHERE conversation_id = %s ORDER BY created_at DESC",
                (conversation_id,),
            )
        else:
            cur.execute("SELECT * FROM uploads ORDER BY created_at DESC")
        rows = cur.fetchall()
    return list(rows)


@router.get("/{upload_id}/file")
def serve_file(upload_id: int, db: psycopg.Connection = Depends(_get_db)):
    with db.cursor() as cur:
        cur.execute("SELECT * FROM uploads WHERE id = %s", (upload_id,))
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, "Upload not found")
    path = os.path.join(UPLOAD_DIR, row["stored_name"])
    if not os.path.exists(path):
        raise HTTPException(404, "File not found on disk")
    return FileResponse(
        path,
        media_type=row["mime_type"] or "application/octet-stream",
        filename=row["filename"],
    )


@router.delete("/{upload_id}", status_code=204)
def delete_upload(upload_id: int, db: psycopg.Connection = Depends(_get_db)):
    with db.cursor() as cur:
        cur.execute("SELECT * FROM uploads WHERE id = %s", (upload_id,))
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, "Upload not found")
    path = os.path.join(UPLOAD_DIR, row["stored_name"])
    if os.path.exists(path):
        os.remove(path)
    with db.cursor() as cur:
        cur.execute("DELETE FROM uploads WHERE id = %s", (upload_id,))
    db.commit()
