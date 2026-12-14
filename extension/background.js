chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "leetcode-accepted" || typeof message.slug !== "string") return false;

  chrome.storage.local.get(["supabaseUrl", "anonKey", "pairingToken"], async (config) => {
    if (!config.supabaseUrl || !config.anonKey || !config.pairingToken) {
      sendResponse({ ok: false, error: "Set up the extension in its Options page first." });
      return;
    }

    try {
      const baseUrl = config.supabaseUrl.replace(/\/+$/, "");
      const response = await fetch(`${baseUrl}/functions/v1/extension-sync`, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          "Content-Type": "application/json",
          "x-algopace-token": config.pairingToken,
        },
        body: JSON.stringify({ slug: message.slug }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Sync failed (${response.status}).`);
      sendResponse({ ok: true, updated: result.updated });
    } catch (error) {
      sendResponse({ ok: false, error: error.message || "Could not sync this submission." });
    }
  });
  return true;
});
