import {
  cloudConfigured,
  createExtensionToken,
  loadUserProgress,
  loadCloudState,
  saveDailyGoal,
  saveProgress,
  signIn,
  signOut,
  signUp,
  supabase,
} from "./lib/cloud.ts";
import { dueQuestions as findDueQuestions, nextReviewDate } from "./lib/progress.ts";

const STATUS_LABELS = {
  "not-started": "Not started",
  "in-progress": "In progress",
  solved: "Solved",
  review: "Needs review",
};
const COLORS = ["#82a983", "#c89c6a", "#8198b3", "#bb8b91", "#a58cb2", "#779d9a"];

const state = {
  user: null,
  questions: [],
  records: {},
  settings: { dailyGoal: 3 },
  view: "overview",
  topic: "",
  toastTimer: null,
  authMode: "sign-in",
  refreshing: false,
  lastProgressRefresh: 0,
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function todayKey(date = new Date()) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function prettyDate(date) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(date);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function recordFor(id) {
  return state.records[id] || {
    id, status: "not-started", attempts: 0, confidence: 0, notes: "", lastPracticed: "", practiceDates: [], nextReview: "", leetcodeSlug: "",
  };
}

function leetcodeUrl(question, record) {
  return record.leetcodeSlug
    ? `https://leetcode.com/problems/${encodeURIComponent(record.leetcodeSlug)}/`
    : question.leetcode_url;
}

function markPracticed(record) {
  const date = todayKey();
  return {
    ...record,
    lastPracticed: date,
    practiceDates: [...new Set([...(record.practiceDates || (record.lastPracticed ? [record.lastPracticed] : [])), date])],
  };
}

function dueQuestions() {
  return findDueQuestions(state.questions, state.records, todayKey());
}

function topicStats() {
  const topics = new Map();
  for (const question of state.questions) {
    const item = topics.get(question.topic) || { name: question.topic, total: 0, solved: 0 };
    item.total += 1;
    if (recordFor(question.id).status === "solved") item.solved += 1;
    topics.set(question.topic, item);
  }
  return [...topics.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function activityCounts(days = 7) {
  const counts = [];
  const now = new Date();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(now);
    date.setDate(now.getDate() - offset);
    const key = todayKey(date);
    const count = Object.values(state.records).filter((record) =>
      (record.practiceDates || [record.lastPracticed]).includes(key)).length;
    counts.push({ key, count, label: new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date), today: offset === 0 });
  }
  return counts;
}

function calculateStreak() {
  const activeDays = new Set(Object.values(state.records).flatMap((record) =>
    record.practiceDates || (record.lastPracticed ? [record.lastPracticed] : [])));
  let date = new Date();
  if (!activeDays.has(todayKey(date))) date.setDate(date.getDate() - 1);
  let streak = 0;
  while (activeDays.has(todayKey(date))) {
    streak += 1;
    date.setDate(date.getDate() - 1);
  }
  return streak;
}

function statusClass(status) {
  return status === "in-progress" ? "in-progress" : status;
}

function renderSidebar() {
  $("#nav-question-count").textContent = state.questions.length;
  $("#nav-review-count").textContent = dueQuestions().length;
  $("#catalog-count").textContent = `${state.questions.length} questions in your sheet`;
  const topics = topicStats();
  $("#topic-nav").innerHTML = topics.map((topic, index) => `
    <button class="topic-link ${state.topic === topic.name && state.view !== "overview" ? "active" : ""}" data-topic="${escapeHTML(topic.name)}">
      <i class="topic-color" style="background:${COLORS[index % COLORS.length]}"></i>
      <span>${escapeHTML(topic.name)}</span><span class="topic-qty">${topic.total}</span>
    </button>`).join("");
  $("#topic-filter").innerHTML = `<option value="">All topics</option>${topics.map((topic) =>
    `<option value="${escapeHTML(topic.name)}">${escapeHTML(topic.name)}</option>`).join("")}`;
  if (state.topic) $("#topic-filter").value = state.topic;
}

function renderActivity() {
  const activity = activityCounts();
  const max = Math.max(1, ...activity.map((day) => day.count));
  $("#activity-chart").innerHTML = activity.map((day) => `
    <div class="activity-day ${day.today ? "today" : ""}" title="${day.count} question${day.count === 1 ? "" : "s"} on ${day.key}">
      <div class="activity-bar-wrap"><i class="activity-bar" style="height:${Math.max(4, day.count / max * 100)}%"></i></div>
      <span>${day.label}</span>
    </div>`).join("");
  const weekTotal = activity.reduce((sum, day) => sum + day.count, 0);
  $("#week-total").textContent = `${weekTotal} this week`;
}

function renderFocusList() {
  const focus = state.questions.filter((question) => recordFor(question.id).status !== "solved").slice(0, 3);
  $("#focus-list").innerHTML = focus.map((question, index) => `
    <div class="focus-row">
      <span class="focus-number">${String(index + 1).padStart(2, "0")}</span>
      <div class="focus-main"><strong>${escapeHTML(question.title)}</strong><span>${escapeHTML(question.topic)} · ${recordFor(question.id).status === "in-progress" ? "In progress" : "Ready when you are"}</span></div>
      <span class="focus-level">${escapeHTML(question.difficulty)}</span>
      <button class="focus-open" data-open-question="${escapeHTML(question.id)}">Open</button>
    </div>`).join("");
  $("#focus-empty").classList.toggle("hidden", focus.length > 0);
}

function renderTopicProgress() {
  const topics = topicStats();
  $("#topic-progress").innerHTML = topics.slice(0, 8).map((topic) => {
    const percent = topic.total ? Math.round(topic.solved / topic.total * 100) : 0;
    return `<div class="topic-progress-row"><strong title="${escapeHTML(topic.name)}">${escapeHTML(topic.name)}</strong><div class="progress-track"><span style="width:${percent}%"></span></div><span>${topic.solved}/${topic.total}</span></div>`;
  }).join("");
  $("#topic-empty").classList.toggle("hidden", topics.length > 0);
}

function renderOverview() {
  const solved = Object.values(state.records).filter((record) => record.status === "solved").length;
  const total = state.questions.length;
  const percent = total ? Math.round(solved / total * 100) : 0;
  const today = todayKey();
  const practicedToday = Object.values(state.records).filter((record) =>
    (record.practiceDates || [record.lastPracticed]).includes(today)).length;
  const due = dueQuestions().length;
  $("#today-date").textContent = prettyDate(new Date());
  $("#solved-total").textContent = solved;
  $("#total-label").textContent = `/ ${total} questions`;
  $("#overall-progress").style.width = `${percent}%`;
  $("#progress-percent").textContent = `${percent}%`;
  $("#progress-caption").textContent = total ? `${total - solved} questions to keep working on` : "Waiting for the default question catalog";
  $("#today-done").textContent = practicedToday;
  $("#goal-value").textContent = state.settings.dailyGoal;
  $("#daily-goal").value = String(state.settings.dailyGoal);
  $("#goal-status").textContent = practicedToday >= state.settings.dailyGoal ? "Commitment met. Nice work!" : `${state.settings.dailyGoal - practicedToday} more to meet today's goal`;
  $("#due-total").textContent = due;
  $("#review-caption").textContent = due ? "A quick revisit will strengthen recall." : "Practice a question to build your review queue.";
  $("#streak-count").textContent = calculateStreak();
  $("#catalog-warning").classList.toggle("hidden", total > 0);
  renderFocusList();
  renderActivity();
  renderTopicProgress();
}

function filteredQuestions() {
  const search = $("#question-search").value.trim().toLowerCase();
  const topic = $("#topic-filter").value;
  const status = $("#status-filter").value;
  const difficulty = $("#difficulty-filter").value;
  let questions = state.view === "review" ? dueQuestions() : state.questions;
  if (state.topic) questions = questions.filter((question) => question.topic === state.topic);
  if (topic) questions = questions.filter((question) => question.topic === topic);
  if (status) questions = questions.filter((question) => recordFor(question.id).status === status);
  if (difficulty) questions = questions.filter((question) => question.difficulty === difficulty);
  if (search) questions = questions.filter((question) => `${question.title} ${question.topic} ${question.question}`.toLowerCase().includes(search));
  return questions;
}

function renderQuestionList() {
  const questions = filteredQuestions();
  $("#question-count-label").textContent = `${questions.length} question${questions.length === 1 ? "" : "s"}`;
  $("#question-list").innerHTML = questions.map((question, index) => {
    const record = recordFor(question.id);
    const difficulty = question.difficulty.toLowerCase();
    const externalUrl = leetcodeUrl(question, record);
    return `<article class="question-card">
      <span class="question-index">${String(index + 1).padStart(2, "0")}</span>
      <div class="question-info">
        <h2 class="question-title" title="${escapeHTML(question.title)}">${escapeHTML(question.title)}</h2>
        <div class="question-subtitle"><span>${escapeHTML(question.topic)}</span><i class="separator">·</i><span>${record.attempts} attempt${record.attempts === 1 ? "" : "s"}</span></div>
      </div>
      <span class="difficulty-tag ${difficulty}">${escapeHTML(question.difficulty)}</span>
      <span class="status-tag ${statusClass(record.status)}">${STATUS_LABELS[record.status] || "Not started"}</span>
      <a class="question-open leetcode-list-link" href="${escapeHTML(externalUrl)}" target="_blank" rel="noopener noreferrer">LeetCode ↗</a>
      <button class="question-open" data-open-question="${escapeHTML(question.id)}">Practice</button>
    </article>`;
  }).join("");
  $("#list-empty").classList.toggle("hidden", questions.length > 0);
}

function render() {
  renderSidebar();
  renderOverview();
  renderQuestionList();
  $("#breadcrumb-current").textContent = state.view === "overview" ? "Overview" : state.view === "review" ? "Review queue" : state.topic || "Practice list";
  $("#overview-view").classList.toggle("hidden", state.view !== "overview");
  $("#practice-view").classList.toggle("hidden", state.view === "overview");
  $$(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.view === state.view));
  $("#list-title").textContent = state.view === "review" ? "Review queue" : state.topic || "Practice list";
  $("#list-subtitle").textContent = state.view === "review"
    ? "Revisit questions you marked for review or that are due for a refresh."
    : "Choose a question, give it an honest attempt, and log what you learned.";
  $("#catalog-warning").classList.toggle("hidden", state.questions.length > 0);
}

function openQuestion(id) {
  const question = state.questions.find((item) => item.id === id);
  if (!question) return;
  const record = recordFor(id);
  const questionText = question.question || "No question statement was found in this file. Use the source file to review the prompt.";
  const externalUrl = leetcodeUrl(question, record);
  const complexity = [question.time_complexity && `Time: ${question.time_complexity}`, question.space_complexity && `Space: ${question.space_complexity}`].filter(Boolean).join(" · ");
  $("#dialog-content").innerHTML = `
    <div class="dialog-body">
      <div class="dialog-topline"><span>${escapeHTML(question.topic)}</span><span>·</span><span>${escapeHTML(question.difficulty)}</span><span>·</span><span>${record.attempts} attempts logged</span></div>
      <h2>${escapeHTML(question.title)}</h2><div class="dialog-path">${escapeHTML(question.source_path)}</div>
      <section class="question-section"><h3>Problem</h3><div class="question-copy">${escapeHTML(questionText)}</div></section>
      <a id="question-leetcode-link" class="button button-outline button-small leetcode-dialog-link" href="${escapeHTML(externalUrl)}" target="_blank" rel="noopener noreferrer">${record.leetcodeSlug ? "Open mapped problem on LeetCode ↗" : "Find this problem on LeetCode ↗"}</a>
      <form id="leetcode-link-form" class="leetcode-mapping-form">
        <label class="form-field">Link the exact LeetCode problem for automatic completion sync
          <input name="leetcode_url" type="text" value="${record.leetcodeSlug ? `https://leetcode.com/problems/${escapeHTML(record.leetcodeSlug)}/` : ""}" placeholder="https://leetcode.com/problems/two-sum/">
        </label>
        <button class="button button-outline button-small" type="submit">${record.leetcodeSlug ? "Update mapping" : "Save exact problem link"}</button>
        <span id="leetcode-link-message" class="mapping-message" role="status" aria-live="polite"></span>
      </form>
      <form id="practice-form">
        <div class="log-form">
          <label class="form-field">Progress status
            <select name="status">
              ${Object.entries(STATUS_LABELS).map(([value, label]) => `<option value="${value}" ${record.status === value ? "selected" : ""}>${label}</option>`).join("")}
            </select>
          </label>
          <label class="form-field">How confident do you feel? (1–5)
            <select name="confidence">
              <option value="0" ${record.confidence === 0 ? "selected" : ""}>Not rated yet</option>
              ${[1, 2, 3, 4, 5].map((value) => `<option value="${value}" ${record.confidence === value ? "selected" : ""}>${value} — ${["", "Need to relearn", "Pretty unsure", "Getting there", "Confident", "Could teach it"][value]}</option>`).join("")}
            </select>
          </label>
          <label class="form-field notes-field">What did you learn? (private notes)
            <textarea name="notes" placeholder="Pattern, snag, or key insight to remember...">${escapeHTML(record.notes)}</textarea>
          </label>
        </div>
        <div class="dialog-actions">
          <div class="secondary-actions"><button type="button" class="button button-outline button-small" data-log-attempt>Log attempt</button><button type="button" class="button button-outline button-small" data-mark-review>Needs review</button></div>
          <button type="submit" class="button button-primary button-small">Save practice</button>
        </div>
      </form>
      ${(question.approach || question.solution) ? `<details class="solution-details"><summary>Reveal approach &amp; solution</summary>
        ${question.approach ? `<section class="question-section"><h3>Approach</h3><div class="question-copy">${escapeHTML(question.approach)}</div></section>` : ""}
        ${complexity ? `<div class="dialog-path">${escapeHTML(complexity)}</div>` : ""}
        ${question.solution ? `<pre class="code-block">${escapeHTML(question.solution)}</pre>` : ""}
      </details>` : ""}
    </div>`;
  $("#question-dialog").showModal();
  $("#leetcode-link-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = new FormData(event.currentTarget).get("leetcode_url");
    const slug = extractLeetcodeSlug(String(input || "").trim());
    if (!slug) {
      $("#leetcode-link-message").textContent = "Enter a LeetCode problem URL such as https://leetcode.com/problems/two-sum/.";
      return;
    }
    const updated = { ...recordFor(id), leetcodeSlug: slug };
    try {
      await saveProgress(state.user.id, updated);
      state.records[id] = updated;
      $("#question-leetcode-link").href = leetcodeUrl(question, updated);
      $("#question-leetcode-link").textContent = "Open mapped problem on LeetCode ↗";
      $("#leetcode-link-form input").value = leetcodeUrl(question, updated);
      $("#leetcode-link-message").textContent = "Exact problem saved. Accepted submissions will now sync.";
      render();
      showToast("LeetCode problem linked to your practice question.");
    } catch (error) {
      $("#leetcode-link-message").textContent = `Could not save this link: ${error.message}`;
    }
  });
  $("#practice-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const status = String(form.get("status"));
    const confidence = Number(form.get("confidence"));
    const updates = {
      ...markPracticed(recordFor(id)),
      status,
      confidence,
      notes: String(form.get("notes") || "").trim(),
      attempts: recordFor(id).attempts + 1,
    };
    updates.nextReview = status === "solved" && confidence > 0 ? nextReviewDate(confidence) : "";
    saveRecord(updates, "Practice saved. Keep showing up.");
  });
  $$("[data-log-attempt]").forEach((button) => button.addEventListener("click", () => {
    const form = $("#practice-form");
    const formData = new FormData(form);
    const nextStatus = formData.get("status") === "not-started" ? "in-progress" : String(formData.get("status"));
    const confidence = Number(formData.get("confidence"));
    const updates = {
      ...markPracticed(recordFor(id)), status: nextStatus, confidence,
      notes: String(formData.get("notes") || "").trim(), attempts: recordFor(id).attempts + 1,
    };
    updates.nextReview = nextStatus === "solved" && confidence > 0 ? nextReviewDate(confidence) : "";
    saveRecord(updates, "Attempt logged. Progress is built one problem at a time.");
  }));
  $$("[data-mark-review]").forEach((button) => button.addEventListener("click", () => {
    const form = $("#practice-form");
    const formData = new FormData(form);
    saveRecord({
      ...markPracticed(recordFor(id)), status: "review", confidence: Number(formData.get("confidence")),
      notes: String(formData.get("notes") || "").trim(), attempts: recordFor(id).attempts + 1,
    }, "Added to your review queue.");
  }));
}

function extractLeetcodeSlug(value) {
  if (/^[a-z0-9-]{1,140}$/i.test(value)) return value.toLowerCase();
  try {
    const url = new URL(value);
    if (!["leetcode.com", "www.leetcode.com"].includes(url.hostname)) return "";
    return url.pathname.match(/^\/problems\/([a-z0-9-]+)(?:\/|$)/i)?.[1]?.toLowerCase() || "";
  } catch {
    return "";
  }
}

async function saveRecord(record, message) {
  try {
    await saveProgress(state.user.id, record);
    state.records[record.id] = record;
    $("#question-dialog").close();
    render();
    showToast(message);
  } catch (error) {
    showToast(`Could not save your progress: ${error.message}`);
  }
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("visible"), 3200);
}

function setView(view) {
  state.view = view;
  state.topic = "";
  $("#question-search").value = "";
  $("#topic-filter").value = "";
  $("#status-filter").value = "";
  $("#difficulty-filter").value = "";
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function saveSettings() {
  await saveDailyGoal(state.user.id, state.settings.dailyGoal);
}

async function exportBackup() {
  const backup = {
    format: "algopace-progress",
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    records: Object.values(state.records),
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `algopace-progress-${todayKey()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  showToast("Progress backup downloaded.");
}

function attachEvents() {
  $$(".nav-link").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
  $$("[data-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
  $("#manage-topics").addEventListener("click", () => setView("practice"));
  $("#question-search").addEventListener("input", renderQuestionList);
  ["#topic-filter", "#status-filter", "#difficulty-filter"].forEach((selector) => $(selector).addEventListener("change", renderQuestionList));
  $("#clear-filters").addEventListener("click", () => {
    $("#question-search").value = "";
    $("#topic-filter").value = "";
    $("#status-filter").value = "";
    $("#difficulty-filter").value = "";
    state.topic = "";
    renderQuestionList();
    renderSidebar();
  });
  $("#daily-goal").addEventListener("change", async (event) => {
    state.settings.dailyGoal = Number(event.target.value);
    try {
      await saveSettings();
      renderOverview();
    } catch (error) {
      showToast(`Could not save your goal: ${error.message}`);
    }
  });
  $("#backup-button").addEventListener("click", exportBackup);
  const refreshOnReturn = () => window.setTimeout(refreshProgress, 1000);
  window.addEventListener("focus", refreshOnReturn);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshOnReturn();
  });
  $("#extension-connect").addEventListener("click", () => {
    $("#extension-message").textContent = "";
    $("#extension-token-wrap").classList.add("hidden");
    $("#extension-dialog").showModal();
  });
  $("#generate-extension-token").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    $("#extension-message").textContent = "Creating a one-time token…";
    try {
      const token = await createExtensionToken();
      $("#extension-token").value = token;
      $("#extension-token-wrap").classList.remove("hidden");
      $("#extension-message").textContent = "Token created. Copy it now and paste it into the extension settings. This rotates any previous token.";
    } catch (error) {
      $("#extension-message").textContent = `Could not create pairing token: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });
  $("#auth-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const button = $("#auth-submit");
    button.disabled = true;
    setAuthMessage(state.authMode === "sign-up" ? "Creating your account…" : "Signing in…");
    try {
      if (state.authMode === "sign-up") {
        const result = await signUp(email, password);
        if (!result.session) {
          setAuthMessage("Account created. Check your email to confirm it, then sign in.", true);
          return;
        }
        await startSession(result.user);
      } else {
        const user = await signIn(email, password);
        await startSession(user);
      }
    } catch (error) {
      setAuthMessage(error.message || "Authentication failed. Please try again.");
    } finally {
      button.disabled = false;
    }
  });
  $("#auth-mode-toggle").addEventListener("click", () => {
    state.authMode = state.authMode === "sign-in" ? "sign-up" : "sign-in";
    $("#auth-title").textContent = state.authMode === "sign-up" ? "Create your account." : "Welcome back.";
    $("#auth-subtitle").textContent = state.authMode === "sign-up" ? "Your progress will sync across your devices." : "Sign in to pick up where you left off.";
    $("#auth-submit").textContent = state.authMode === "sign-up" ? "Create account" : "Sign in";
    $("#auth-mode-toggle").textContent = state.authMode === "sign-up" ? "Already have an account? Sign in" : "New here? Create an account";
    setAuthMessage("");
  });
  $("#sign-out").addEventListener("click", async () => {
    try {
      await signOut();
      showSignIn();
    } catch (error) {
      showToast(`Could not sign out: ${error.message}`);
    }
  });
  document.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-open-question]");
    if (opener) openQuestion(opener.dataset.openQuestion);
    const topicButton = event.target.closest("[data-topic]");
    if (topicButton) {
      state.topic = topicButton.dataset.topic;
      state.view = "practice";
      $("#question-search").value = "";
      render();
    }
  });
}

async function refreshProgress() {
  if (!state.user || state.refreshing || Date.now() - state.lastProgressRefresh < 1500) return;
  state.refreshing = true;
  state.lastProgressRefresh = Date.now();
  try {
    const progress = await loadUserProgress(state.user.id);
    state.records = progress.records;
    state.settings.dailyGoal = progress.dailyGoal;
    render();
  } catch (error) {
    showToast(`Could not sync your latest progress: ${error.message}`);
  } finally {
    state.refreshing = false;
  }
}

function setAuthMessage(message, success = false) {
  const target = $("#auth-message");
  target.textContent = message;
  target.classList.toggle("success", success);
}

function showSignIn(message = "") {
  state.user = null;
  state.questions = [];
  state.records = {};
  $(".app-shell").classList.add("hidden");
  $("#auth-gate").classList.remove("hidden");
  $("#auth-config-notice").classList.toggle("hidden", cloudConfigured);
  $("#auth-form-wrap").classList.toggle("hidden", !cloudConfigured);
  setAuthMessage(message);
}

async function startSession(user) {
  setAuthMessage("");
  try {
    const cloudState = await loadCloudState(user);
    state.user = cloudState.user;
    state.questions = cloudState.questions.map((question) => ({
      ...question,
      source_path: question.source_path || question.id,
      leetcode_url: question.leetcode_url || `https://leetcode.com/problemset/?search=${encodeURIComponent(question.title)}`,
    }));
    state.records = cloudState.records;
    state.settings.dailyGoal = cloudState.dailyGoal;
    $("#profile-email").textContent = user.email || "My practice";
    $("#auth-gate").classList.add("hidden");
    $(".app-shell").classList.remove("hidden");
    render();
  } catch (error) {
    setAuthMessage(`Could not load your practice data: ${error.message}`);
    throw error;
  }
}

async function initialize() {
  attachEvents();
  $("#today-date").textContent = prettyDate(new Date());
  if (!cloudConfigured || !supabase) {
    showSignIn();
    return;
  }
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (data.session?.user) await startSession(data.session.user);
    else showSignIn();
    supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") showSignIn();
    });
  } catch (error) {
    console.error("Could not initialize AlgoPace.", error);
    showSignIn(`Could not connect to Supabase: ${error.message}`);
  }
}

initialize();
