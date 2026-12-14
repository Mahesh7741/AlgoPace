let submitClickedAt = 0;
let acceptedReportedFor = "";
let checkTimer = 0;

function currentProblemSlug() {
  const match = window.location.pathname.match(/^\/problems\/([a-z0-9-]+)(?:\/|$)/i);
  return match ? match[1].toLowerCase() : "";
}

function isSubmitControl(target) {
  if (!(target instanceof Element)) return false;
  const control = target.closest("button, [role='button']");
  return control && !control.disabled && /^\s*submit\s*$/i.test(control.innerText || control.getAttribute("aria-label") || "");
}

function hasAcceptedResult() {
  const nodes = document.querySelectorAll("div, span, p");
  return [...nodes].some((node) =>
    node.children.length === 0 && /^\s*Accepted(?:\s|$)/i.test(node.textContent || ""));
}

async function reportAcceptedSubmission() {
  const slug = currentProblemSlug();
  if (!slug || !chrome?.runtime?.id || acceptedReportedFor === slug) return;
  acceptedReportedFor = slug;
  const response = await chrome.runtime.sendMessage({ type: "leetcode-accepted", slug });
  if (!response?.ok) {
    acceptedReportedFor = "";
    console.warn("AlgoPace could not sync this LeetCode result:", response?.error || "No response.");
  }
}

document.addEventListener("click", (event) => {
  if (isSubmitControl(event.target)) {
    submitClickedAt = Date.now();
    acceptedReportedFor = "";
  }
}, true);

const observer = new MutationObserver(() => {
  if (!submitClickedAt || Date.now() - submitClickedAt > 120_000) {
    submitClickedAt = 0;
    return;
  }
  clearTimeout(checkTimer);
  checkTimer = window.setTimeout(() => {
    if (hasAcceptedResult()) {
      submitClickedAt = 0;
      reportAcceptedSubmission();
    }
  }, 300);
});

observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
