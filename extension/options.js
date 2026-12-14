const form = document.querySelector("#settings-form");
const status = document.querySelector("#status");

chrome.storage.local.get(["supabaseUrl", "anonKey", "pairingToken"], (config) => {
  for (const [name, value] of Object.entries(config)) {
    const input = form.elements.namedItem(name);
    if (input) input.value = value;
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const config = Object.fromEntries(new FormData(form));
  const url = String(config.supabaseUrl).replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
    status.textContent = "Enter the Supabase project URL (https://<project>.supabase.co).";
    return;
  }
  if (!/^[a-f0-9]{64}$/i.test(String(config.pairingToken))) {
    status.textContent = "The pairing token should be the 64-character token generated in AlgoPace.";
    return;
  }
  chrome.storage.local.set({ ...config, supabaseUrl: url }, () => {
    status.textContent = chrome.runtime.lastError?.message || "Connection saved. Accepted submissions will sync from LeetCode problem pages.";
  });
});
