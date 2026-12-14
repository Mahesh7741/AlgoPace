import { createClient, type User } from "@supabase/supabase-js";
import type {
  Difficulty,
  PracticeRecord,
  Question,
  Sheet,
  SheetModule,
  SheetPermission,
  SheetPermissionLevel,
  SheetVisibility,
} from "./question";

const SYSTEM_SHEET_KEY = "strivers-a2z";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

export const cloudConfigured = Boolean(
  supabaseUrl?.startsWith("https://")
  && supabaseUrl.endsWith(".supabase.co")
  && supabaseAnonKey
  && !supabaseUrl.includes("YOUR_PROJECT_ID")
  && !supabaseAnonKey.includes("YOUR_SUPABASE"),
);
export const supabase = cloudConfigured ? createClient(supabaseUrl!, supabaseAnonKey!) : null;

export interface CloudState {
  user: User;
  sheets: Sheet[];
  sheet: Sheet;
  modules: SheetModule[];
  permissions: SheetPermission[];
  questions: Question[];
  records: Record<string, PracticeRecord>;
  dailyGoal: number;
  isAdmin: boolean;
  canEditSheet: boolean;
  canManageSheet: boolean;
}

export interface CloudProgress {
  records: Record<string, PracticeRecord>;
  dailyGoal: number;
}

export interface QuestionInput {
  title: string;
  topic: string;
  difficulty: Difficulty;
  question: string;
  approach: string;
  solution: string;
  time_complexity: string;
  space_complexity: string;
  source_path: string;
  leetcode_slug: string;
  leetcode_url: string;
}

function requireClient() {
  if (!supabase) throw new Error("Supabase is not configured. Copy .env.example to .env.local and add your project URL and publishable key.");
  return supabase;
}

export async function signInWithOAuth(provider: "google" | "github") {
  const { data, error } = await requireClient().auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${window.location.origin}${window.location.pathname}`,
    },
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await requireClient().auth.signOut();
  if (error) throw error;
}

export async function getCurrentUser() {
  const { data, error } = await requireClient().auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function loadAccessibleSheets(): Promise<Sheet[]> {
  const client = requireClient();
  const { data, error } = await client.from("sheets")
    .select("id, owner_id, name, description, visibility, is_system, system_key, archived_at")
    .order("is_system", { ascending: false })
    .order("name");
  if (error) throw error;
  return (data || []) as Sheet[];
}

export async function loadSheetCatalog(sheetId: string): Promise<{ modules: SheetModule[]; questions: Question[] }> {
  const client = requireClient();
  const { data: moduleData, error: moduleError } = await client.from("sheet_modules")
    .select("id, sheet_id, name, sort_order, archived_at")
    .eq("sheet_id", sheetId)
    .order("sort_order")
    .order("name");
  if (moduleError) throw moduleError;

  const modules = (moduleData || []) as SheetModule[];
  const activeNames = modules.filter((module) => !module.archived_at).map((module) => module.name);
  if (!activeNames.length) return { modules, questions: [] };

  const { data: questionData, error: questionError } = await client.from("questions")
    .select("*")
    .eq("sheet_id", sheetId)
    .is("archived_at", null)
    .in("topic", activeNames)
    .order("topic_order")
    .order("sort_order");
  if (questionError) throw questionError;
  return { modules, questions: (questionData || []) as Question[] };
}

export async function loadSheetManagementCatalog(sheetId: string): Promise<{ modules: SheetModule[]; questions: Question[] }> {
  const client = requireClient();
  const [moduleResult, questionResult] = await Promise.all([
    client.from("sheet_modules")
      .select("id, sheet_id, name, sort_order, archived_at")
      .eq("sheet_id", sheetId)
      .order("sort_order")
      .order("name"),
    client.from("questions")
      .select("*")
      .eq("sheet_id", sheetId)
      .order("topic_order")
      .order("sort_order"),
  ]);
  if (moduleResult.error) throw moduleResult.error;
  if (questionResult.error) throw questionResult.error;
  return {
    modules: (moduleResult.data || []) as SheetModule[],
    questions: (questionResult.data || []) as Question[],
  };
}

export async function loadCloudState(user: User, selectedSheetId?: string): Promise<CloudState> {
  const client = requireClient();
  const [sheets, adminResult, progress] = await Promise.all([
    loadAccessibleSheets(),
    client.rpc("is_admin"),
    loadUserProgress(user.id),
  ]);
  if (adminResult.error) throw adminResult.error;
  if (!sheets.length) throw new Error("No sheets are available to this account.");

  const sheet = sheets.find((item) => item.id === selectedSheetId)
    || sheets.find((item) => item.system_key === SYSTEM_SHEET_KEY)
    || sheets[0];
  const [catalog, permissionsResult] = await Promise.all([
    loadSheetCatalog(sheet.id),
    client.from("sheet_permissions")
      .select("sheet_id, user_id, user_email, permission")
      .eq("user_id", user.id),
  ]);
  if (permissionsResult.error) throw permissionsResult.error;
  const permissions = (permissionsResult.data || []) as SheetPermission[];
  const isAdmin = Boolean(adminResult.data);
  const canManageSheet = sheet.owner_id === user.id || (sheet.is_system && isAdmin);
  const canEditSheet = canManageSheet || permissions.some((item) =>
    item.sheet_id === sheet.id && item.permission === "editor");
  return {
    user,
    sheets,
    sheet,
    modules: catalog.modules,
    permissions,
    questions: catalog.questions.map((question) => ({
      ...question,
      source_path: question.source_path || question.id,
      leetcode_url: question.leetcode_url
        || `https://leetcode.com/problemset/?search=${encodeURIComponent(question.title)}`,
    })),
    records: progress.records,
    dailyGoal: progress.dailyGoal,
    isAdmin,
    canEditSheet,
    canManageSheet,
  };
}

export async function createSheet(
  name: string,
  description: string,
  ownerId: string,
  visibility: SheetVisibility,
) {
  const { data, error } = await requireClient().from("sheets")
    .insert({ owner_id: ownerId, name: name.trim(), description: description.trim(), visibility })
    .select("id, owner_id, name, description, visibility, is_system, system_key, archived_at")
    .single();
  if (error) throw error;
  return data as Sheet;
}

export async function updateSheet(sheetId: string, values: { name: string; description: string; visibility: SheetVisibility }) {
  const { error } = await requireClient().from("sheets")
    .update({ ...values, name: values.name.trim(), description: values.description.trim(), updated_at: new Date().toISOString() })
    .eq("id", sheetId);
  if (error) throw error;
}

export async function createSheetModule(sheetId: string, name: string, sortOrder: number) {
  const { data, error } = await requireClient().from("sheet_modules")
    .insert({ sheet_id: sheetId, name: name.trim(), sort_order: sortOrder })
    .select("id, sheet_id, name, sort_order, archived_at")
    .single();
  if (error) throw error;
  return data as SheetModule;
}

export async function updateSheetModule(moduleId: string, name: string, sortOrder: number) {
  const { error } = await requireClient().rpc("update_sheet_module", {
    p_module_id: moduleId,
    p_name: name.trim(),
    p_sort_order: sortOrder,
  });
  if (error) throw error;
}

export async function archiveSheetModule(moduleId: string, archived: boolean) {
  const { error } = await requireClient().from("sheet_modules")
    .update({ archived_at: archived ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
    .eq("id", moduleId);
  if (error) throw error;
}

export async function createSheetQuestion(
  sheetId: string,
  topicOrder: number,
  input: QuestionInput,
) {
  const client = requireClient();
  const { data: lastQuestion, error: orderError } = await client.from("questions")
    .select("sort_order")
    .eq("sheet_id", sheetId)
    .eq("topic", input.topic)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (orderError) throw orderError;

  const { error } = await client.from("questions").insert({
    id: crypto.randomUUID(),
    sheet_id: sheetId,
    ...input,
    source_path: input.source_path.trim() || "User-created question",
    leetcode_slug: input.leetcode_slug.trim(),
    leetcode_url: input.leetcode_url.trim() || `https://leetcode.com/problemset/?search=${encodeURIComponent(input.title)}`,
    topic_order: topicOrder,
    sort_order: (lastQuestion?.sort_order ?? -1) + 1,
  });
  if (error) throw error;
}

export async function updateSheetQuestion(
  sheetId: string,
  questionId: string,
  topicOrder: number,
  input: QuestionInput,
) {
  const client = requireClient();
  const { data: current, error: currentError } = await client.from("questions")
    .select("topic, sort_order")
    .eq("id", questionId)
    .eq("sheet_id", sheetId)
    .single();
  if (currentError) throw currentError;

  let sortOrder = current.sort_order;
  if (current.topic !== input.topic) {
    const { data: lastQuestion, error: orderError } = await client.from("questions")
      .select("sort_order")
      .eq("sheet_id", sheetId)
      .eq("topic", input.topic)
      .neq("id", questionId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (orderError) throw orderError;
    sortOrder = (lastQuestion?.sort_order ?? -1) + 1;
  }

  const { error } = await client.from("questions")
    .update({
      ...input,
      source_path: input.source_path.trim() || "User-created question",
      leetcode_slug: input.leetcode_slug.trim(),
      leetcode_url: input.leetcode_url.trim() || `https://leetcode.com/problemset/?search=${encodeURIComponent(input.title)}`,
      topic_order: topicOrder,
      sort_order: sortOrder,
      updated_at: new Date().toISOString(),
    })
    .eq("id", questionId)
    .eq("sheet_id", sheetId);
  if (error) throw error;
}

export async function archiveSheetQuestion(sheetId: string, questionId: string, archived: boolean) {
  const { error } = await requireClient().from("questions")
    .update({ archived_at: archived ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
    .eq("id", questionId)
    .eq("sheet_id", sheetId);
  if (error) throw error;
}

export async function loadSheetPermissions(sheetId: string): Promise<SheetPermission[]> {
  const { data, error } = await requireClient().from("sheet_permissions")
    .select("sheet_id, user_id, user_email, permission")
    .eq("sheet_id", sheetId)
    .order("user_email");
  if (error) throw error;
  return (data || []) as SheetPermission[];
}

export async function grantSheetAccess(sheetId: string, email: string, permission: SheetPermissionLevel) {
  const { data, error } = await requireClient().rpc("grant_sheet_access", {
    p_sheet_id: sheetId,
    p_email: email,
    p_permission: permission,
  });
  if (error) throw error;
  return (data || []) as SheetPermission[];
}

export async function revokeSheetAccess(sheetId: string, userId: string) {
  const { error } = await requireClient().from("sheet_permissions")
    .delete()
    .eq("sheet_id", sheetId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function loadUserProgress(userId: string): Promise<CloudProgress> {
  const client = requireClient();
  const [recordResult, settingsResult] = await Promise.all([
    client.from("user_progress").select("*").eq("user_id", userId),
    client.from("user_settings").select("daily_goal").eq("user_id", userId).maybeSingle(),
  ]);
  if (recordResult.error) throw recordResult.error;
  if (settingsResult.error) throw settingsResult.error;

  const records = Object.fromEntries((recordResult.data || []).map((row) => [row.question_id, {
    id: row.question_id,
    status: row.status,
    attempts: row.attempts,
    confidence: row.confidence,
    notes: row.notes || "",
    lastPracticed: row.last_practiced || "",
    practiceDates: row.practice_dates || [],
    nextReview: row.next_review || "",
    leetcodeSlug: row.leetcode_slug || "",
  } satisfies PracticeRecord]));
  return { records, dailyGoal: settingsResult.data?.daily_goal || 3 };
}

export async function saveProgress(userId: string, record: PracticeRecord) {
  const { error } = await requireClient().from("user_progress").upsert({
    user_id: userId,
    question_id: record.id,
    status: record.status,
    attempts: record.attempts,
    confidence: record.confidence,
    notes: record.notes,
    last_practiced: record.lastPracticed || null,
    practice_dates: record.practiceDates,
    next_review: record.nextReview || null,
    leetcode_slug: record.leetcodeSlug || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,question_id" });
  if (error) throw error;
}

export async function saveDailyGoal(userId: string, dailyGoal: number) {
  const { error } = await requireClient().from("user_settings").upsert({
    user_id: userId,
    daily_goal: dailyGoal,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw error;
}

export async function createExtensionToken() {
  const client = requireClient();
  const { data, error } = await client.functions.invoke<{ token: string }>("extension-pair", {
    body: {},
  });
  if (error) throw error;
  if (!data?.token) throw new Error("The extension pairing function did not return a token.");
  return data.token;
}
