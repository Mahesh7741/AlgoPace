"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import type { CloudState, QuestionInput } from "../lib/cloud";
import {
  archiveSheetModule,
  archiveSheetQuestion,
  cloudConfigured,
  createExtensionToken,
  createSheet,
  createSheetModule,
  createSheetQuestion,
  grantSheetAccess,
  loadCloudState,
  loadSheetManagementCatalog,
  loadSheetPermissions,
  loadUserProgress,
  revokeSheetAccess,
  saveDailyGoal,
  saveProgress,
  signInWithOAuth,
  signOut,
  supabase,
  updateSheet,
  updateSheetModule,
  updateSheetQuestion,
} from "../lib/cloud";
import { formatWorkspaceLoadError } from "../lib/cloud-errors";
import { getModuleStats, getPracticeStreak, recordFor } from "../lib/dashboard";
import { dueQuestions, localDateKey } from "../lib/progress";
import type { PracticeRecord, Question, SheetModule, SheetPermissionLevel, SheetVisibility } from "../lib/question";
import { AppShell, type WorkspaceView } from "./app-shell";
import { AuthGate, type OAuthProvider } from "./auth-gate";
import { Brand } from "./brand";
import { ExtensionDialog } from "./extension-dialog";
import { Overview } from "./overview";
import { QuestionList } from "./question-list";
import { QuestionPracticeDialog } from "./question-practice-dialog";
import { SheetEditorDialog } from "./sheet-editor-dialog";
import { SheetManagerDialog } from "./sheet-manager-dialog";
import { Toast } from "./toast";

interface ManagementCatalog {
  modules: SheetModule[];
  questions: Question[];
}

function avatarUrl(user: User) {
  const metadata = user.user_metadata || {};
  const image = metadata.avatar_url || metadata.picture;
  if (typeof image !== "string") return "";
  try {
    const url = new URL(image);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export function AlgoPaceApp() {
  const sessionRequestId = useRef(0);
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<CloudState | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMessage, setAuthMessage] = useState("");
  const [busyProvider, setBusyProvider] = useState<OAuthProvider | null>(null);
  const [view, setView] = useState<WorkspaceView>("overview");
  const [topic, setTopic] = useState("");
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");
  const [selectedQuestionId, setSelectedQuestionId] = useState("");
  const [sheetManagerOpen, setSheetManagerOpen] = useState(false);
  const [sheetEditorOpen, setSheetEditorOpen] = useState(false);
  const [extensionOpen, setExtensionOpen] = useState(false);
  const [managementCatalog, setManagementCatalog] = useState<ManagementCatalog>({ modules: [], questions: [] });
  const [sheetPermissions, setSheetPermissions] = useState<CloudState["permissions"]>([]);
  const [toastMessage, setToastMessage] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!cloudConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let active = true;
    const clearSession = () => {
      sessionRequestId.current += 1;
      setUser(null);
      setWorkspace(null);
      setManagementCatalog({ modules: [], questions: [] });
      setSheetPermissions([]);
      setAuthLoading(false);
    };

    async function hydrateSession(currentUser: User) {
      const currentRequest = ++sessionRequestId.current;
      setAuthLoading(true);
      setAuthMessage("");
      setUser(currentUser);
      try {
        const cloudState = await loadCloudState(currentUser);
        if (active && currentRequest === sessionRequestId.current) setWorkspace(cloudState);
      } catch (error) {
        if (active && currentRequest === sessionRequestId.current) {
          setWorkspace(null);
          setAuthMessage(formatWorkspaceLoadError(error));
        }
      } finally {
        if (active && currentRequest === sessionRequestId.current) setAuthLoading(false);
      }
    }

    const subscription = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_OUT") {
        clearSession();
      } else if (event === "SIGNED_IN" && session?.user) {
        void hydrateSession(session.user);
      }
    }).data.subscription;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAuthMessage(`Could not connect to Supabase: ${error.message}`);
        setAuthLoading(false);
      } else if (data.session?.user) {
        void hydrateSession(data.session.user);
      } else {
        setAuthLoading(false);
      }
    }).catch((error: unknown) => {
      if (!active) return;
      setAuthMessage(`Could not connect to Supabase: ${error instanceof Error ? error.message : String(error)}`);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  async function retryWorkspaceLoad() {
    if (!user) return;
    const currentRequest = ++sessionRequestId.current;
    setAuthLoading(true);
    setAuthMessage("");
    try {
      const cloudState = await loadCloudState(user);
      if (currentRequest === sessionRequestId.current) setWorkspace(cloudState);
    } catch (error) {
      if (currentRequest === sessionRequestId.current) {
        setAuthMessage(formatWorkspaceLoadError(error));
      }
    } finally {
      if (currentRequest === sessionRequestId.current) setAuthLoading(false);
    }
  }

  useEffect(() => {
    if (!workspace) return;
    let active = true;
    let refreshing = false;
    let lastRefresh = 0;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    const userId = workspace.user.id;

    const refreshProgress = () => {
      if (timeout) clearTimeout(timeout);
      timeout = setTimeout(async () => {
        if (!active || refreshing || Date.now() - lastRefresh < 1500) return;
        refreshing = true;
        lastRefresh = Date.now();
        try {
          const progress = await loadUserProgress(userId);
          if (active) {
            setWorkspace((current) => current && ({
              ...current,
              records: progress.records,
              dailyGoal: progress.dailyGoal,
            }));
          }
        } catch (error) {
          if (active) showToast(`Could not sync your latest progress: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
          refreshing = false;
        }
      }, 1000);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshProgress();
    };
    window.addEventListener("focus", refreshProgress);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      if (timeout) clearTimeout(timeout);
      window.removeEventListener("focus", refreshProgress);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [workspace?.user.id]);

  function showToast(message: string) {
    setToastMessage(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(""), 3200);
  }

  async function handleSignIn(provider: OAuthProvider) {
    setBusyProvider(provider);
    setAuthMessage(`Connecting to ${provider === "google" ? "Google" : "GitHub"}…`);
    try {
      await signInWithOAuth(provider);
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Authentication failed. Please try again.");
      setBusyProvider(null);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
    } catch (error) {
      showToast(`Could not sign out: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function refreshSheetEditor(sheetId = workspace?.sheet.id) {
    if (!workspace || !sheetId) return;
    const cloudState = await loadCloudState(workspace.user, sheetId);
    const [catalog, permissions] = await Promise.all([
      loadSheetManagementCatalog(sheetId),
      cloudState.canManageSheet && !cloudState.sheet.is_system
        ? loadSheetPermissions(sheetId)
        : Promise.resolve([]),
    ]);
    setWorkspace(cloudState);
    setManagementCatalog(catalog);
    setSheetPermissions(permissions);
  }

  async function openSheetManager() {
    if (!workspace) return;
    try {
      const cloudState = await loadCloudState(workspace.user, workspace.sheet.id);
      setWorkspace(cloudState);
      setSheetManagerOpen(true);
    } catch (error) {
      showToast(`Could not load your sheets: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function openSheetEditor(sheetId: string) {
    if (!workspace) return;
    try {
      const cloudState = await loadCloudState(workspace.user, sheetId);
      if (!cloudState.canEditSheet) {
        showToast("You have view-only access to this sheet.");
        return;
      }
      const [catalog, permissions] = await Promise.all([
        loadSheetManagementCatalog(sheetId),
        cloudState.canManageSheet && !cloudState.sheet.is_system
          ? loadSheetPermissions(sheetId)
          : Promise.resolve([]),
      ]);
      setWorkspace(cloudState);
      setManagementCatalog(catalog);
      setSheetPermissions(permissions);
      setSheetManagerOpen(false);
      setSheetEditorOpen(true);
    } catch (error) {
      showToast(`Could not open sheet management: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function activateSheet(sheetId: string) {
    if (!workspace) return;
    try {
      const cloudState = await loadCloudState(workspace.user, sheetId);
      setWorkspace(cloudState);
      setView("overview");
      setTopic("");
      setSearch("");
      setModuleFilter("");
      setStatusFilter("");
      setDifficultyFilter("");
      setSheetManagerOpen(false);
      setSheetEditorOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      showToast(`Could not open this sheet: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function handleCreateSheet(name: string, description: string, visibility: SheetVisibility) {
    if (!workspace) return;
    const sheet = await createSheet(name, description, workspace.user.id, visibility);
    const cloudState = await loadCloudState(workspace.user, sheet.id);
    setWorkspace(cloudState);
    setManagementCatalog({ modules: [], questions: [] });
    setSheetPermissions([]);
    showToast(`${visibility === "public" ? "Public" : "Private"} sheet created.`);
  }

  async function updateCurrentSheet(values: { name: string; description: string; visibility: SheetVisibility }) {
    if (!workspace) return;
    if (!values.name) throw new Error("Enter a name for your sheet.");
    await updateSheet(workspace.sheet.id, values);
    await refreshSheetEditor();
    showToast("Sheet settings saved.");
  }

  async function changePermission(email: string, level: SheetPermissionLevel) {
    if (!workspace) return;
    await grantSheetAccess(workspace.sheet.id, email, level);
    await refreshSheetEditor();
    showToast(level === "blocked" ? `Access blocked for ${email}.` : `Sheet shared with ${email}.`);
  }

  async function removePermission(userId: string) {
    if (!workspace) return;
    await revokeSheetAccess(workspace.sheet.id, userId);
    await refreshSheetEditor();
    showToast("Permission removed.");
  }

  async function addModule(name: string, order: number) {
    if (!workspace) return;
    await createSheetModule(workspace.sheet.id, name, order);
    await refreshSheetEditor();
    showToast("Module added.");
  }

  async function editModule(id: string, name: string, order: number) {
    await updateSheetModule(id, name, order);
    await refreshSheetEditor();
    showToast("Module updated.");
  }

  async function setModuleArchived(id: string, archived: boolean) {
    await archiveSheetModule(id, archived);
    await refreshSheetEditor();
    showToast(archived ? "Module archived." : "Module restored.");
  }

  async function saveQuestion(id: string, moduleOrder: number, input: QuestionInput) {
    if (!workspace) return;
    if (id) await updateSheetQuestion(workspace.sheet.id, id, moduleOrder, input);
    else await createSheetQuestion(workspace.sheet.id, moduleOrder, input);
    await refreshSheetEditor();
    showToast(id ? "Question updated." : "Question added.");
  }

  async function setQuestionArchived(id: string, archived: boolean) {
    if (!workspace) return;
    await archiveSheetQuestion(workspace.sheet.id, id, archived);
    await refreshSheetEditor();
    showToast(archived ? "Question archived." : "Question restored.");
  }

  async function savePracticeRecord(record: PracticeRecord, message: string) {
    if (!workspace) return;
    await saveProgress(workspace.user.id, record);
    setWorkspace((current) => current && ({
      ...current,
      records: { ...current.records, [record.id]: record },
    }));
    setSelectedQuestionId("");
    showToast(message);
  }

  async function saveLeetCodeMapping(record: PracticeRecord) {
    if (!workspace) return;
    await saveProgress(workspace.user.id, record);
    setWorkspace((current) => current && ({
      ...current,
      records: { ...current.records, [record.id]: record },
    }));
    showToast("LeetCode problem linked to your practice question.");
  }

  async function changeDailyGoal(goal: number) {
    if (!workspace) return;
    setWorkspace((current) => current && ({ ...current, dailyGoal: goal }));
    try {
      await saveDailyGoal(workspace.user.id, goal);
    } catch (error) {
      showToast(`Could not save your goal: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function exportBackup() {
    if (!workspace) return;
    const backup = {
      format: "algopace-progress",
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: { dailyGoal: workspace.dailyGoal },
      records: Object.values(workspace.records),
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `algopace-progress-${localDateKey()}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    showToast("Progress backup downloaded.");
  }

  function navigate(viewToSet: WorkspaceView) {
    setView(viewToSet);
    setTopic("");
    setSearch("");
    setModuleFilter("");
    setStatusFilter("");
    setDifficultyFilter("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function selectTopic(topicToSet: string) {
    setTopic(topicToSet);
    setView("practice");
    setSearch("");
  }

  const due = useMemo(
    () => workspace ? dueQuestions(workspace.questions, workspace.records) : [],
    [workspace],
  );
  const topics = useMemo(
    () => workspace ? getModuleStats(workspace.modules, workspace.questions, workspace.records) : [],
    [workspace],
  );
  const visibleQuestions = useMemo(() => {
    if (!workspace) return [];
    const source = view === "review" ? due : workspace.questions;
    const query = search.trim().toLowerCase();
    return source.filter((question) =>
      (!topic || question.topic === topic)
      && (!moduleFilter || question.topic === moduleFilter)
      && (!statusFilter || recordFor(workspace.records, question.id).status === statusFilter)
      && (!difficultyFilter || question.difficulty === difficultyFilter)
      && (!query || `${question.title} ${question.topic} ${question.question}`.toLowerCase().includes(query)));
  }, [difficultyFilter, due, moduleFilter, search, statusFilter, topic, view, workspace]);

  const activeQuestion = workspace?.questions.find((question) => question.id === selectedQuestionId) || null;

  if (!user) {
    return (
      <AuthGate
        configured={cloudConfigured}
        message={authLoading ? "Checking your account…" : authMessage}
        busyProvider={busyProvider}
        onSignIn={handleSignIn}
      />
    );
  }

  if (!workspace) {
    return (
      <main className="auth-gate">
        <section className="auth-card">
          <Brand auth />
          {authLoading ? (
            <p className="auth-subtitle" role="status">Loading your practice space…</p>
          ) : (
            <>
              <span className="eyebrow"><span className="eyebrow-dot" /> Account connected</span>
              <h1>One setup step left.</h1>
              <p className="auth-subtitle">You’re signed in, but AlgoPace couldn’t load your practice data.</p>
              <div className="auth-config-notice">
                <p>{authMessage || "Check your Supabase database setup, then retry."}</p>
              </div>
              <div className="auth-providers">
                <button className="button button-primary" type="button" disabled={authLoading} onClick={() => void retryWorkspaceLoad()}>
                  Retry loading
                </button>
                <button className="auth-provider-button" type="button" disabled={authLoading} onClick={() => void handleSignOut()}>
                  Sign out
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    );
  }

  return (
    <>
      <AppShell
        user={workspace.user}
        sheets={workspace.sheets}
        sheet={workspace.sheet}
        topics={topics}
        view={view}
        topic={topic}
        questionCount={workspace.questions.length}
        reviewCount={due.length}
        streak={getPracticeStreak(workspace.questions, workspace.records)}
        avatarUrl={avatarUrl(workspace.user)}
        onNavigate={navigate}
        onSelectTopic={selectTopic}
        onSelectSheet={(sheetId) => void activateSheet(sheetId)}
        onManageSheets={() => void openSheetManager()}
        onManageModules={() => void (workspace.canEditSheet ? openSheetEditor(workspace.sheet.id) : openSheetManager())}
        onConnectExtension={() => setExtensionOpen(true)}
        onExport={() => void exportBackup()}
        onSignOut={() => void handleSignOut()}
      >
        {view === "overview" ? (
          <Overview
            sheet={workspace.sheet}
            modules={workspace.modules}
            questions={workspace.questions}
            records={workspace.records}
            dailyGoal={workspace.dailyGoal}
            canEditSheet={workspace.canEditSheet}
            onDailyGoalChange={(goal) => void changeDailyGoal(goal)}
            onNavigate={navigate}
            onOpenQuestion={setSelectedQuestionId}
            onManageSheet={() => void openSheetEditor(workspace.sheet.id)}
          />
        ) : (
          <QuestionList
            view={view}
            topic={topic}
            modules={workspace.modules}
            questions={visibleQuestions}
            totalQuestionCount={workspace.questions.length}
            records={workspace.records}
            search={search}
            moduleFilter={moduleFilter}
            statusFilter={statusFilter}
            difficultyFilter={difficultyFilter}
            onSearch={setSearch}
            onModuleFilter={setModuleFilter}
            onStatusFilter={setStatusFilter}
            onDifficultyFilter={setDifficultyFilter}
            onClear={() => {
              setSearch("");
              setModuleFilter("");
              setStatusFilter("");
              setDifficultyFilter("");
              setTopic("");
            }}
            onOpenQuestion={setSelectedQuestionId}
          />
        )}
      </AppShell>
      <QuestionPracticeDialog
        key={activeQuestion?.id || "closed"}
        question={activeQuestion}
        record={recordFor(workspace.records, selectedQuestionId)}
        open={Boolean(activeQuestion)}
        onClose={() => setSelectedQuestionId("")}
        onSave={savePracticeRecord}
        onSaveMapping={saveLeetCodeMapping}
      />
      <SheetManagerDialog
        open={sheetManagerOpen}
        sheets={workspace.sheets}
        selectedSheetId={workspace.sheet.id}
        userId={workspace.user.id}
        permissions={workspace.permissions}
        isAdmin={workspace.isAdmin}
        onClose={() => setSheetManagerOpen(false)}
        onCreate={handleCreateSheet}
        onSelect={(sheetId) => void activateSheet(sheetId)}
        onEdit={(sheetId) => void openSheetEditor(sheetId)}
      />
      <SheetEditorDialog
        key={workspace.sheet.id}
        open={sheetEditorOpen}
        sheet={workspace.sheet}
        modules={managementCatalog.modules}
        questions={managementCatalog.questions}
        permissions={sheetPermissions}
        canEdit={workspace.canEditSheet}
        canManage={workspace.canManageSheet}
        onClose={() => setSheetEditorOpen(false)}
        onUpdateSheet={updateCurrentSheet}
        onGrant={changePermission}
        onRevoke={removePermission}
        onCreateModule={addModule}
        onUpdateModule={editModule}
        onArchiveModule={setModuleArchived}
        onSaveQuestion={saveQuestion}
        onArchiveQuestion={setQuestionArchived}
      />
      <ExtensionDialog
        open={extensionOpen}
        onClose={() => setExtensionOpen(false)}
        onGenerate={createExtensionToken}
      />
      <Toast message={toastMessage} />
    </>
  );
}
