# Proposed parse-order server fixes

This folder is a deployable proposal for the existing STLU service at `/opt/parse-order`. It is **not** a new AI provider. It keeps local Ollama `qwen2.5:1.5b` and the live contract:

- `GET /api/parse-order/health`
- `POST /api/parse-order` with `{ text, language, items }`

The GitHub Pages game already calls that endpoint. These files exist so the VPS copy can be updated without putting a model key in the browser.

## Live bugs this proposal fixes

1. The prompt ignored the shelf `items` list and copied spoken names.
2. Misspellings such as `two appels` returned `orders: []`.
3. `validate.py` raised `NameError: idx_after` and HTTP 500 for `potatoes kg`.
4. The 8 second timeout and max 2 concurrent requests produced occasional 504s.

## Deploy on the STLU VPS

```bash
# Keep a backup of the running service first.
sudo cp -a /opt/parse-order /opt/parse-order.bak.$(date +%Y%m%d)

sudo cp backend/parse-order/*.py /opt/parse-order/
# Restart whichever unit currently serves parse-order, for example:
sudo systemctl restart parse-order
curl -sS https://stlu-001.sanketptt.com/api/parse-order/health
```

Confirm nginx still proxies `/api/parse-order` to this process, and that CORS still allows `https://vibhvesh.github.io` and `https://sanketptt.com`.

Ollama must already have `qwen2.5:1.5b`:

```bash
ollama pull qwen2.5:1.5b
```

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Local Ollama |
| `OLLAMA_MODEL` | `qwen2.5:1.5b` | Existing model |
| `PARSE_TIMEOUT_S` | `20` | Was 8 seconds |
| `PARSE_CONCURRENCY` | `4` | Was 2 |
| `PARSE_BIND` | `127.0.0.1:8092` | Local bind behind nginx |
