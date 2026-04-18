"""
AIRNotes Backend — Ollama LLM service
Streams completions from the Ollama /api/chat endpoint.

Handles common Ollama errors gracefully:
- 404: model not found / not pulled
- Connection refused: Ollama not running
"""
import json
from typing import AsyncIterator
import httpx
from config import OLLAMA_BASE_URL, OLLAMA_MODEL


async def stream_chat(
    messages: list[dict],
    model: str = OLLAMA_MODEL,
) -> AsyncIterator[str]:
    """
    Yields text chunks as they arrive from Ollama.
    Each `messages` entry must be {"role": "user"|"assistant"|"system", "content": "..."}
    On error, yields a human-readable error message instead of crashing.
    """
    url = f"{OLLAMA_BASE_URL}/api/chat"
    payload = {
        "model": model,
        "messages": messages,
        "stream": True,
    }

    try:
        async with httpx.AsyncClient(timeout=None) as client:
            async with client.stream("POST", url, json=payload) as response:
                if response.status_code == 404:
                    yield (
                        f"⚠️ Model **{model}** was not found in Ollama.\n\n"
                        f"Please pull it first:\n```\nollama pull {model}\n```"
                    )
                    return

                if response.status_code != 200:
                    body = await response.aread()
                    yield f"⚠️ Ollama returned HTTP {response.status_code}: {body.decode(errors='replace')}"
                    return

                async for raw_line in response.aiter_lines():
                    if not raw_line:
                        continue
                    data = json.loads(raw_line)
                    content = data.get("message", {}).get("content", "")
                    if content:
                        yield content
                    if data.get("done"):
                        break

    except httpx.ConnectError:
        yield (
            "⚠️ Cannot connect to Ollama. "
            f"Is it running? Expected at: {OLLAMA_BASE_URL}\n\n"
            "Start it with: `ollama serve`"
        )
    except Exception as exc:
        yield f"⚠️ Unexpected error communicating with Ollama: {exc}"


async def simple_chat(messages: list[dict], model: str = OLLAMA_MODEL) -> str:
    """Non-streaming version — returns the full response string."""
    text = ""
    async for chunk in stream_chat(messages, model):
        text += chunk
    return text
