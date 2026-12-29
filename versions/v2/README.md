# AI Chrome Assistant v2

The backend-based release. The Chrome extension sends requests to a Flask service on `127.0.0.1:5000`; the service calls Gemini and/or Ollama and protects access with a pairing token.

See the [repository README](../../README.md) for Windows installation, routing behaviour, security limitations, and testing instructions.

## Components

- `extension/` — Manifest V3 Chrome extension
- `backend/` — Flask app, configuration helper, requirements, and mocked unit tests

Run backend tests from this directory after installing dependencies:

```powershell
..\..\versions\v2\backend\.venv\Scripts\python.exe -m unittest -v
```
