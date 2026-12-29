import getpass
import re
import secrets
from pathlib import Path

path = Path(__file__).with_name(".env")
if path.exists():
    raise SystemExit("An .env file already exists. Edit it directly to preserve your settings.")
key = getpass.getpass("Gemini API key (leave blank for local only): ").strip()
if not re.fullmatch(r"[A-Za-z0-9._-]*", key):
    raise SystemExit("Unexpected key format. Edit .env manually if necessary.")
token = secrets.token_urlsafe(32)
path.write_text(
    f"GEMINI_API_KEY={key}\nGEMINI_MODEL=gemini-3.5-flash-lite\n"
    f"BACKEND_TOKEN={token}\nOLLAMA_URL=http://127.0.0.1:11434\n"
    "OLLAMA_GENERAL_MODEL=qwen3:4b\nOLLAMA_CODE_MODEL=qwen2.5-coder:3b\n",
    encoding="utf-8",
)
print("Created backend/.env. Copy BACKEND_TOKEN from it into extension settings.")
