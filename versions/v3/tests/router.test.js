import test from "node:test";
import assert from "node:assert/strict";
import {ask, DEFAULTS, validLocalModel} from "../extension/router.js";

const req = {action: "explain", text: "Hello", question: "", messages: []};
const settings = {...DEFAULTS, key: "test-key"};
const json = data => new Response(JSON.stringify(data), {status: 200});
function localResponse() {
    return new Response(JSON.stringify({message: {content: "Local answer"}, done: true}) + "\n");
}

test("automatic uses Gemini without contacting Ollama", async () => {
    const calls = [];
    const result = await ask(req, settings, async (url, options) => {
        calls.push(url);
        assert.equal(options.headers["x-goog-api-key"], "test-key");
        return json({candidates: [{content: {parts: [{text: "Cloud answer"}]}}]});
    });
    assert.equal(result.provider, "gemini");
    assert.equal(calls.length, 1);
});
test("network failure falls back to installed local model", async () => {
    const result = await ask(req, settings, async (url, options) => {
        if (url.includes("googleapis")) throw new TypeError("offline");
        assert.equal(options.headers?.["x-goog-api-key"], undefined);
        if (url.endsWith("/api/tags")) return json({models: [{name: DEFAULTS.generalModel}]});
        return localResponse();
    });
    assert.equal(result.provider, "ollama");
    assert.equal(result.answer, "Local answer");
    assert.ok(result.fallback_reason);
});
test("local mode never contacts Google and selects code model", async () => {
    const result = await ask({...req, action: "fix_code"}, {...settings, mode: "local"}, async (url, options) => {
        assert.ok(url.startsWith("http://127.0.0.1:11434/"));
        if (url.endsWith("/api/tags")) return json({models: [{name: DEFAULTS.codeModel}]});
        assert.equal(JSON.parse(options.body).model, DEFAULTS.codeModel);
        return localResponse();
    });
    assert.equal(result.model, DEFAULTS.codeModel);
});
test("authentication and quota errors do not silently fall back", async () => {
    for (const status of [401, 403, 429]) {
        let calls = 0;
        await assert.rejects(ask(req, settings, async () => { calls++; return new Response("", {status}); }));
        assert.equal(calls, 1);
    }
});
test("Gemini only does not fall back", async () => {
    await assert.rejects(ask(req, {...settings, mode: "gemini"}, async () => { throw new Error(); }));
});
test("rejects missing and cloud local models", async () => {
    assert.equal(validLocalModel("example:cloud"), false);
    await assert.rejects(ask(req, {...settings, mode: "local"}, async () =>
        json({models: [{name: DEFAULTS.generalModel, remote_model: "remote"}]})));
});
test("rejects oversized input", async () => {
    await assert.rejects(ask({...req, text: "x".repeat(24001)}, settings, async () => { throw new Error(); }));
});
test("forwards conversation history", async () => {
    await ask({...req, messages: [{role: "user", content: "Hi"}, {role: "assistant", content: "Hello"}]}, settings,
        async (_, options) => {
            assert.equal(JSON.parse(options.body).contents.length, 3);
            return json({candidates: [{content: {parts: [{text: "OK"}]}}]});
        });
});
