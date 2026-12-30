#!/usr/bin/env python3
"""Proposed replacement for /opt/parse-order on the STLU VPS."""

from __future__ import annotations

import json
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

from catalog import catalog_index
from ollama_client import OLLAMA_MODEL, generate, model_loaded
from prompt import build_prompt
from validate import extract_json, validate_orders

PARSE_CONCURRENCY = int(os.getenv("PARSE_CONCURRENCY", "4"))
BIND = os.getenv("PARSE_BIND", "127.0.0.1:8092")
GATE = threading.BoundedSemaphore(PARSE_CONCURRENCY)


def json_bytes(payload: dict, status: int = 200) -> tuple[int, bytes]:
    return status, json.dumps(payload, ensure_ascii=False).encode()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A003
        return

    def _send(self, status: int, payload: dict, extra_headers: dict | None = None) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        if extra_headers:
            for key, value in extra_headers.items():
                self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        if path == "/api/parse-order/health":
            self._send(200, {"status": "ok", "model": OLLAMA_MODEL, "model_loaded": model_loaded()})
            return
        self._send(404, {"error": "Not Found", "orders": []})

    def do_POST(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        if path != "/api/parse-order":
            self._send(404, {"error": "Not Found", "orders": []})
            return
        length = int(self.headers.get("Content-Length") or 0)
        try:
            payload = json.loads(self.rfile.read(length).decode() or "{}")
        except json.JSONDecodeError:
            self._send(400, {"error": "invalid JSON", "orders": []})
            return
        text = payload.get("text")
        items = payload.get("items")
        language = str(payload.get("language") or "en")
        if not isinstance(text, str) or not text.strip():
            self._send(400, {"error": "text must be a non-empty string", "orders": []})
            return
        if not isinstance(items, list) or not items:
            self._send(400, {"error": "items must be a non-empty list of catalog names", "orders": []})
            return
        if not all(isinstance(item, str) for item in items):
            self._send(400, {"error": "items must be strings", "orders": []})
            return

        started = time.time()
        acquired = GATE.acquire(timeout=float(os.getenv("PARSE_TIMEOUT_S", "20")))
        if not acquired:
            self._send(504, {"error": "parser busy", "orders": []})
            return
        try:
            raw = generate(build_prompt(text.strip(), language, catalog_index(items)))
            orders = validate_orders(extract_json(raw), catalog_index(items), text)
            elapsed_ms = int((time.time() - started) * 1000)
            self._send(200, {"orders": orders}, {"x-parse-ms": str(elapsed_ms)})
        except Exception:
            # Never leak a validator crash as HTTP 500. Fall back to shelf matching.
            orders = validate_orders({"orders": []}, catalog_index(items), text)
            elapsed_ms = int((time.time() - started) * 1000)
            self._send(200, {"orders": orders, "fallback": True}, {"x-parse-ms": str(elapsed_ms)})
        finally:
            GATE.release()


def main() -> None:
    host, port = BIND.split(":")
    server = ThreadingHTTPServer((host, int(port)), Handler)
    server.serve_forever()


if __name__ == "__main__":
    main()
