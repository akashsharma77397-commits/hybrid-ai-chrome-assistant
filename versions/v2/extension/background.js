const ACTIONS = new Set(["ask", "explain", "summarize", "translate", "explain_code", "fix_code", "rewrite", "professional"]);

chrome.storage.local.setAccessLevel({accessLevel: "TRUSTED_CONTEXTS"});
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id || !sender.tab || message?.type !== "ASK_AI") return;
    (async () => {
        if (!ACTIONS.has(message.action) || typeof message.text !== "string" ||
            !message.text.trim() || message.text.length > 24000 ||
            typeof message.question !== "string" || message.question.length > 4000 ||
            !Array.isArray(message.messages) || message.messages.length > 12 ||
            message.messages.some(m => !m || !["user", "assistant"].includes(m.role) ||
                typeof m.content !== "string" || m.content.length > 16000)) {
            throw new Error("Invalid request or text too long.");
        }
        const {token = "", mode = "auto"} = await chrome.storage.local.get(["token", "mode"]);
        if (!token) throw new Error("Open extension settings and enter your pairing token.");
        const response = await fetch("http://127.0.0.1:5000/ask", {
            method: "POST",
            headers: {"Content-Type": "application/json", "X-Assistant-Token": token},
            body: JSON.stringify({action: message.action, text: message.text,
                question: message.question, messages: message.messages, mode}),
            signal: AbortSignal.timeout(280000)
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || "Backend request failed.");
        return data;
    })().then(sendResponse).catch(error => sendResponse({
        success: false,
        error: error instanceof TypeError ? "Cannot reach the local backend. Start app.py." : error.message
    }));
    return true;
});
