# AI Chrome Assistant v3

The standalone release. It has no Python, Flask service, or pairing token: the extension calls Gemini and Ollama directly. Ollama must be running with an installed local model for Local-only mode and for eligible automatic fallback.

See the [repository README](../../README.md) for Windows installation, security limitations, and routing behaviour.

Run the mocked router tests from this directory:

```powershell
npm.cmd test
```
