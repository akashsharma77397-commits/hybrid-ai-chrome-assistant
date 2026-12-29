(() => {
    if (document.getElementById("aca-v2-root")) return;
    const host = document.createElement("div");
    host.id = "aca-v2-root";
    document.documentElement.appendChild(host);
    const root = host.attachShadow({mode: "closed"});
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = chrome.runtime.getURL("style.css");
    root.appendChild(stylesheet);
    const actions = [
        ["ask", "Ask"], ["explain", "Explain"], ["summarize", "Summarize"],
        ["translate", "Translate"], ["explain_code", "Explain Code"],
        ["fix_code", "Fix Code"], ["rewrite", "Rewrite"], ["professional", "Professional"]
    ];
    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = text;
        if (className) node.className = className;
        return node;
    }
    function button(text, handler) {
        const b = element("button", text);
        b.type = "button";
        b.addEventListener("click", handler);
        return b;
    }
    let trigger, menu, panel, activeRequest = 0;
    function dismissMenu() {
        trigger?.remove(); menu?.remove();
        trigger = menu = null;
    }
    function dismissPanel() {
        activeRequest++;
        panel?.remove(); panel = null;
    }
    function showMenu(text) {
        dismissMenu();
        menu = element("div", undefined, "menu");
        menu.appendChild(element("strong", "AI Assistant"));
        for (const [action, label] of actions) {
            menu.appendChild(button(label, () => {
                dismissMenu();
                let question = "";
                if (action === "ask") {
                    question = window.prompt("What would you like to ask about this text?")?.trim();
                    if (!question) return;
                }
                if (action === "translate") {
                    const language = window.prompt("Translate into which language?", "Hindi")?.trim();
                    if (!language) return;
                    question = "Translate into " + language.slice(0, 100) + ".";
                }
                run({text, action, question, history: []});
            }));
        }
        menu.appendChild(button("Cancel", dismissMenu));
        root.appendChild(menu);
    }
    function drawPanel(session, answer, provider, model, loading, error) {
        panel?.remove();
        panel = element("section", undefined, "panel");
        panel.setAttribute("aria-label", "AI Assistant");
        const header = element("header");
        header.append(element("strong", "AI Assistant"), button("×", dismissPanel));
        panel.append(header);
        panel.append(element("div", "Selected text", "label"), element("div", session.text, "selected"));
        panel.append(element("div", provider ? provider + " · " + model : "Response", "label"));
        panel.append(element("div", loading ? "Generating…" : error || answer, "answer"));
        const bar = element("div", undefined, "bar");
        if (!loading && !error && answer) {
            bar.append(button("Copy", async () => {
                try { await navigator.clipboard.writeText(answer); } catch { /* Clipboard may be blocked by the site. */ }
            }));
        }
        if (!loading) bar.append(button("Regenerate", () => run(session)));
        panel.append(bar);
        if (!loading && !error && answer) {
            const form = element("form");
            const input = element("input");
            input.placeholder = "Ask a follow-up…";
            input.maxLength = 4000;
            input.required = true;
            const submit = element("button", "Send");
            submit.type = "submit";
            form.append(input, submit);
            form.addEventListener("submit", event => {
                event.preventDefault();
                const question = input.value.trim();
                if (!question) return;
                const previous = [
                    ...session.history,
                    {role: "user", content: "Selected text:\n" + session.text + "\nUser request:\n" + (session.question || session.action)},
                    {role: "assistant", content: answer.slice(0, 16000)}
                ].slice(-12);
                run({text: session.text, action: "ask", question, history: previous});
            });
            panel.append(form);
        }
        root.appendChild(panel);
    }
    function run(session) {
        const id = ++activeRequest;
        drawPanel(session, "", "", "", true);
        chrome.runtime.sendMessage({
            type: "ASK_AI", action: session.action, text: session.text,
            question: session.question || "", messages: session.history
        }, response => {
            const runtimeError = chrome.runtime.lastError?.message;
            if (id !== activeRequest) return;
            if (runtimeError || !response?.success) {
                drawPanel(session, "", "", "", false, runtimeError || response?.error || "Request failed.");
                return;
            }
            drawPanel(session, response.answer, response.provider + (response.fallback_reason ? " (fallback)" : ""),
                response.model, false);
        });
    }
    document.addEventListener("mouseup", event => {
        if (event.composedPath().includes(host)) return;
        dismissMenu();
        const target = event.target;
        if (target instanceof Element && target.closest("input, textarea, [contenteditable], [type=password]")) return;
        const selection = window.getSelection();
        const text = selection?.toString().trim();
        if (!text || !selection.rangeCount) return;
        if (text.length > 24000) return;
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        trigger = button("✨ Ask AI", () => showMenu(text));
        trigger.className = "trigger";
        trigger.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - 110)) + "px";
        trigger.style.top = Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 48)) + "px";
        trigger.addEventListener("mousedown", e => e.preventDefault());
        root.appendChild(trigger);
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") { dismissMenu(); dismissPanel(); }
    });
    window.addEventListener("scroll", dismissMenu, {passive: true});
})();
