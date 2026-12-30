"""Local Ollama client. No cloud AI provider is used."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b")
PARSE_TIMEOUT_S = float(os.getenv("PARSE_TIMEOUT_S", "20"))


def model_loaded() -> bool:
    try:
        with urllib.request.urlopen(f"{OLLAMA_URL}/api/tags", timeout=3) as response:
            data = json.loads(response.read().decode())
        names = [str(model.get("name") or "") for model in data.get("models") or []]
        return any(name == OLLAMA_MODEL or name.startswith(OLLAMA_MODEL) for name in names)
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError):
        return False


def generate(prompt: str) -> str:
    body = json.dumps({
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "format": "json",
        "options": {"temperature": 0},
    }).encode()
    request = urllib.request.Request(
        f"{OLLAMA_URL}/api/generate",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=PARSE_TIMEOUT_S) as response:
        data = json.loads(response.read().decode())
    return str(data.get("response") or "")
