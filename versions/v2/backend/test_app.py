import unittest
from unittest.mock import patch, Mock

import app as backend


class RouterTests(unittest.TestCase):
    def setUp(self):
        server = patch.dict(backend.app.config, {"SERVER_NAME": "127.0.0.1:5000"})
        server.start()
        self.addCleanup(server.stop)
        self.client = backend.app.test_client()
        self.token = patch.object(backend, "TOKEN", "a" * 40)
        self.token.start()
        self.addCleanup(self.token.stop)
        self.headers = {"X-Assistant-Token": "a" * 40}

    def ask(self, **kwargs):
        return self.client.post("/ask", json={"text": "Hello", **kwargs}, headers=self.headers)

    def test_requires_token_and_rejects_web_origins(self):
        self.assertEqual(self.client.post("/ask", json={"text": "hi"}).status_code, 401)
        headers = {**self.headers, "Origin": "https://example.com"}
        self.assertEqual(self.client.post("/ask", json={"text": "hi"}, headers=headers).status_code, 403)

    def test_auto_gemini(self):
        with patch.object(backend, "gemini", return_value="Cloud"), patch.object(backend, "ollama") as local:
            r = self.ask()
            self.assertEqual(r.json["provider"], "gemini")
            local.assert_not_called()

    def test_network_falls_back(self):
        error = backend.ProviderError("network", "Offline", 503, True)
        with patch.object(backend, "gemini", side_effect=error), patch.object(backend, "ollama", return_value=("Local", "test")):
            r = self.ask()
            self.assertEqual(r.json["provider"], "ollama")
            self.assertEqual(r.json["fallback_reason"], "Offline")

    def test_auth_does_not_fallback(self):
        error = backend.ProviderError("auth", "Invalid key", 401)
        with patch.object(backend, "gemini", side_effect=error), patch.object(backend, "ollama") as local:
            self.assertEqual(self.ask().status_code, 401)
            local.assert_not_called()

    def test_local_never_calls_cloud(self):
        with patch.object(backend, "gemini") as cloud, patch.object(backend, "ollama", return_value=("Local", "test")):
            self.assertEqual(self.ask(mode="local").json["provider"], "ollama")
            cloud.assert_not_called()

    def test_gemini_only_does_not_fallback(self):
        error = backend.ProviderError("network", "Offline", 503, True)
        with patch.object(backend, "gemini", side_effect=error), patch.object(backend, "ollama") as local:
            self.assertEqual(self.ask(mode="gemini").status_code, 503)
            local.assert_not_called()

    def test_validation(self):
        for payload in ({"text": ""}, {"action": "unknown"}, {"messages": [{"role": "system", "content": "x"}]}):
            self.assertEqual(self.ask(**payload).status_code, 400)

    def test_code_model(self):
        response = Mock(ok=True)
        response.json.return_value = {"message": {"content": "Fixed"}}
        with patch.object(backend.requests, "post", return_value=response) as post:
            self.assertEqual(self.ask(mode="local", action="fix_code").status_code, 200)
            self.assertEqual(post.call_args.kwargs["json"]["model"], backend.CODE)


if __name__ == "__main__":
    unittest.main()
