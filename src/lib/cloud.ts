import { createClient, type User } from "@supabase/supabase-js";
import type { PracticeRecord, Question } from "./question";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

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
  questions: Question[];
  records: Record<string, PracticeRecord>;
  dailyGoal: number;
}

export interface CloudProgress {
  records: Record<string, PracticeRecord>;
  dailyGoal: number;
}

function requireClient() {
  if (!supabase) throw new Error("Supabase is not configured. Copy .env.example to .env.local and add your project URL and publishable key.");
  return supabase;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await requireClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signUp(email: string, password: string) {
  const { data, error } = await requireClient().auth.signUp({ email, password });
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

export async function loadCloudState(user: User): Promise<CloudState> {
  const client = requireClient();
  const [questionResult, progress] = await Promise.all([
    client.from("questions").select("*").order("topic_order").order("sort_order"),
    loadUserProgress(user.id),
  ]);
  if (questionResult.error) throw questionResult.error;

  return {
    user,
    questions: (questionResult.data || []) as Question[],
    records: progress.records,
    dailyGoal: progress.dailyGoal,
  };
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
