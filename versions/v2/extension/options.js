const token = document.getElementById("token");
const mode = document.getElementById("mode");
const status = document.getElementById("status");
chrome.storage.local.get(["token", "mode"]).then(saved => {
    token.value = saved.token || "";
    mode.value = saved.mode || "auto";
});
document.getElementById("settings").addEventListener("submit", async event => {
    event.preventDefault();
    await chrome.storage.local.set({token: token.value.trim(), mode: mode.value});
    status.textContent = "Settings saved.";
});
document.getElementById("test").addEventListener("click", async () => {
    try {
        const r = await fetch("http://127.0.0.1:5000/health", {
            headers: {"X-Assistant-Token": token.value.trim()}, signal: AbortSignal.timeout(5000)
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        status.textContent = "Backend connected. Gemini configured: " + (data.gemini_configured ? "yes" : "no") +
            ". Local models: " + data.general_model + ", " + data.code_model;
    } catch (error) {
        status.textContent = error.message || "Connection failed.";
    }
});
