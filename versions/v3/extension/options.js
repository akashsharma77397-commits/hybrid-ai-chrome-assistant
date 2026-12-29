import {DEFAULTS, validLocalModel} from "./router.js";
const byId = id => document.getElementById(id);
const status = byId("status");
const ready = chrome.storage.local.setAccessLevel({accessLevel: "TRUSTED_CONTEXTS"});
await ready;
const saved = await chrome.storage.local.get(DEFAULTS);
for (const id of Object.keys(DEFAULTS)) byId(id).value = saved[id];
byId("settings").addEventListener("submit", async event => {
    event.preventDefault();
    const settings = Object.fromEntries(Object.keys(DEFAULTS).map(id => [id, byId(id).value.trim()]));
    if (!validLocalModel(settings.generalModel) || !validLocalModel(settings.codeModel)) {
        status.textContent = "Enter valid local model names without cloud tags."; return;
    }
    if (settings.mode !== "local" && !settings.key) {
        status.textContent = "Enter a Gemini key or select Local only."; return;
    }
    await chrome.storage.local.set(settings);
    status.textContent = "Settings saved.";
});
byId("testLocal").addEventListener("click", async () => {
    status.textContent = "Connecting to Ollama…";
    try {
        const result = await chrome.runtime.sendMessage({type: "LIST_LOCAL"});
        if (!result?.success) throw new Error(result?.error || "Connection failed.");
        byId("models").replaceChildren(...result.models.map(name => {
            const option = document.createElement("option"); option.value = name; return option;
        }));
        status.textContent = result.models.length ? "Local models: " + result.models.join(", ") :
            "No local models found. Pull a model with Ollama first.";
    } catch (error) { status.textContent = error.message; }
});
byId("testGemini").addEventListener("click", async () => {
    const key = byId("key").value.trim(), model = byId("geminiModel").value.trim();
    if (!key || !/^[a-zA-Z0-9._-]+$/.test(model)) {
        status.textContent = "Enter a key and valid model ID first."; return;
    }
    status.textContent = "Checking Gemini model access…";
    try {
        const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model, {
            headers: {"x-goog-api-key": key}, redirect: "error", signal: AbortSignal.timeout(10000)
        });
        status.textContent = r.ok ? "Gemini model metadata accessible. Try an action to verify generation." :
            "Gemini returned HTTP " + r.status + ". Check the key and model.";
    } catch { status.textContent = "Cannot reach Gemini. Check your connection."; }
});
