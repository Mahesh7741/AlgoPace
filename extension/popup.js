chrome.storage.local.get(["supabaseUrl", "anonKey", "pairingToken"], (config) => {
  document.querySelector("#connection-status").textContent =
    config.supabaseUrl && config.anonKey && config.pairingToken
      ? "Connected. Solve a problem on LeetCode to sync it."
      : "Finish connecting your Supabase project and AlgoPace account.";
});

document.querySelector("#open-settings").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
