# Hybrid AI Chrome Assistant

Selected-text assistance for Chrome with Gemini, local Ollama inference, automatic model routing, and follow-up conversations.

Author: **Akash Vishwakarma**

Version 3 is the recommended version for new installations. Version 2 remains available for users who prefer a local Flask service between Chrome and the model providers.

## Features

- Ask, Explain, Summarize, Translate, Explain Code, Fix Code, Rewrite, and Professional actions
- Follow-up questions with recent conversation context
- Gemini cloud inference and local Ollama inference
- Automatic routing with explicit Gemini-only and Local-only modes
- Separate general and coding model selection
- Selected text is rendered as plain text in the extension UI
- Mocked tests that do not require API credentials or live model services

## Versions at a glance

| Version | Architecture | Gemini key location | Local inference | Recommended |
| --- | --- | --- | --- | --- |
| v2.0 | Chrome extension + Python Flask backend | Backend `.env` | Flask calls Ollama | For backend-based setups |
| v3.0 | Standalone Chrome extension | Chrome extension local storage | Extension calls Ollama directly | Yes |

v2 requires the Flask backend to be running at `127.0.0.1:5000` and uses a pairing token. v3 requires no Python or Flask backend, but Ollama must be running for Local-only mode and for automatic fallback when Gemini is unavailable.

## Architecture

### v2.0: backend-based

```mermaid
flowchart LR
    A[Chrome content script] --> B[Extension service worker]
    B -->|token + request| C[Flask on 127.0.0.1:5000]
    C -->|Automatic or Gemini-only| D[Gemini API]
    C -->|Local-only or eligible fallback| E[Ollama on 127.0.0.1:11434]
    C --> B
```

The backend keeps the Gemini key in its local `.env`, validates the pairing token and request shape, and chooses Gemini or Ollama.

### v3.0: standalone extension

```mermaid
flowchart LR
    A[Chrome content script] --> B[Extension service worker]
    B -->|Automatic or Gemini-only| C[Gemini API]
    B -->|Local-only or eligible fallback| D[Ollama on 127.0.0.1:11434]
    B --> A
```

The v3 service worker stores settings in Chrome extension local storage and calls both providers directly. The UI waits for a completed local response even though Ollama is requested in streaming mode.

## Routing and online/offline behaviour

In Automatic mode, both versions try Gemini first. They fall back to Ollama only for a Gemini connection failure or a Gemini server-side failure (HTTP 5xx). Invalid credentials, quota/rate-limit responses, invalid configuration, and other client errors are shown to the user instead of being silently routed to a different provider. Local-only mode never calls Gemini.

Local inference is not available merely because the machine is offline: Ollama must be running and the selected local model must already be installed. v3 checks the Ollama model list and rejects entries identified as cloud/remote models.

## Repository layout

```text
hybrid-ai-chrome-assistant/
├── README.md
├── .gitignore
├── docs/screenshots/
├── scripts/validate-manifests.mjs
├── versions/
│   ├── v2/
│   │   ├── extension/
│   │   ├── backend/
│   │   └── README.md
│   └── v3/
│       ├── extension/
│       ├── tests/
│       ├── package.json
│       └── README.md
└── .github/workflows/ci.yml
```

## Installation on Windows

### v3 (recommended)

Install a recent Chrome and [Ollama](https://ollama.com/) if local inference is needed. Get a Gemini key from [Google AI Studio](https://aistudio.google.com/apikey).

Pull local models from PowerShell:

```powershell
ollama pull qwen3:4b
ollama pull qwen2.5-coder:3b
ollama list
```

1. Start Ollama.
2. Open `chrome://extensions` and enable Developer mode.
3. Select **Load unpacked** and choose `versions\v3\extension`.
4. Open the extension settings, enter the Gemini key if using Automatic or Gemini-only mode, and save.
5. Use **List local models**, enter installed general and coding model names, and save.
6. If Ollama rejects the extension origin, configure `OLLAMA_ORIGINS` with the exact extension ID, restart Ollama, and try the model-list check again. Keep Ollama bound to loopback.
7. Refresh a normal webpage, select text, and click **Ask AI**.

v3 stores the Gemini key and model settings in extension local storage. Chrome extension storage is not encrypted; use a restricted key and do not publish it.

### v2 (Flask backend)

Install Python 3.10+ and Ollama. From PowerShell:

```powershell
cd versions\v2\backend
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe setup_config.py
```

The setup script creates a private `backend\.env` with an optional Gemini key, a random `BACKEND_TOKEN`, and the configured Ollama models. Start the backend with:

```powershell
.\.venv\Scripts\python.exe app.py
```

Leave it running. In Chrome, load `versions\v2\extension` as an unpacked extension, open its settings, paste the `BACKEND_TOKEN`, choose a mode, and use **Test backend**. Do not load v2 and v3 at the same time while testing.

## Security and privacy

- `.env` files, API keys, pairing tokens, virtual environments, caches, dependencies, archives, and private directories are ignored by Git.
- The live v2 `.env` that existed in the input workspace is intentionally not part of the organized copy. If that key or token has ever been shared or committed elsewhere, rotate it before publishing; this preparation does not rewrite Git history.
- v2 keeps the Gemini key in the backend environment and checks a pairing token, loopback host, and Chrome extension origin. The Flask development server is intended for personal local use, not public exposure.
- v3 keeps the Gemini key in Chrome extension local storage restricted to trusted extension contexts. Local extension storage is not encrypted and may be exposed if the browser profile is compromised.
- Automatic and Gemini-only modes send selected text and recent conversation context to Google when Gemini is used. Choose Local-only mode for text that must stay on the computer.
- Ollama is contacted over loopback. Its origin configuration and any cloud-enabled model behaviour remain the user's responsibility.
- Both versions validate action names, modes, text lengths, conversation roles, model names, and provider responses. Responses are inserted with `textContent`, not HTML.
- Chrome does not inject the content script into Chrome internal pages or the Chrome Web Store.

## Testing and validation

From the repository root:

```powershell
node scripts\validate-manifests.mjs
node --test versions\v3\tests\*.test.js
```

For v2, install Python dependencies in `versions\v2\backend\.venv` and run:

```powershell
versions\v2\backend\.venv\Scripts\python.exe -m unittest -v
```

The tests mock Gemini and Ollama; they do not need API keys, a running Ollama instance, or browser interaction. Live provider checks and loading an unpacked extension remain manual checks.

## Troubleshooting

- **No Ask AI button:** refresh the webpage, check site access, and verify the extension is enabled.
- **Gemini error:** confirm the key, model ID, project access, and quota in AI Studio.
- **Ollama connection error:** start Ollama, verify its loopback URL and origin allowance, and run `ollama list`.
- **Local model not found:** pull the model and use its exact name in settings.
- **v2 backend error:** start `app.py`, use the matching pairing token, and check that port 5000 is free.
- **After source changes:** click Reload on `chrome://extensions` and refresh the webpage.

## Screenshots

## 📸 Screenshots

### Ai Assistant Main menu
![Ai Assistant Main menu](docs/screenshots/Screenshot 2026-12-30 001245.png)

### Gemini Online Mode
![Gemini Online](docs/screenshots/Screenshot 2026-12-30 001316.png)

### Ollama Offline Mode
![Ollama Offline](docs/screenshots/Screenshot 2026-12-30 001602.png)

### Extension Settings
![Extension Settings](docs/screenshots/Screenshot 2026-12-30 001755.png)

### Code Explanation
![Code Explanation](docs/screenshots/Screenshot 2026-12-30 002221.png)

### Follow-up Conversation
![Follow-up Conversation](docs/screenshots/Screenshot 2026-12-30 005051.png)

### Both Version V2 and V3
![Both Version V2 and V3](docs/screenshots/Screenshot 2026-12-30 002839.png)

## Roadmap

- Add optional incremental rendering for local Ollama responses.
- Add a more durable conversation view with explicit retention controls.
- Add browser-level smoke tests for permissions, settings, and selected-text actions.
- Revisit provider configuration as Gemini and Ollama APIs evolve.

## License

No license has been added because a license choice was not authorized in the supplied request. Choose and add a license before presenting the repository as open source.

## Author

Akash Vishwakarma
