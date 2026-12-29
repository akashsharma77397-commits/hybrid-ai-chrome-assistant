import {ask, DEFAULTS, listLocalModels} from "./router.js";
// Restrict storage to extension pages and the service worker.
const ready = chrome.storage.local.setAccessLevel({accessLevel: "TRUSTED_CONTEXTS"});
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message?.type === "ASK_AI" && sender.tab) {
        (async () => {
            await ready;
            const settings = await chrome.storage.local.get(DEFAULTS);
            return {success: true, ...await ask(message, settings)};
        })().then(sendResponse).catch(error => sendResponse({success: false, error: error.message || "Request failed."}));
        return true;
    }
    if (message?.type === "LIST_LOCAL" && sender.url === chrome.runtime.getURL("options.html")) {
        listLocalModels().then(models => sendResponse({success: true, models}))
            .catch(error => sendResponse({success: false, error: error.message}));
        return true;
    }
});
