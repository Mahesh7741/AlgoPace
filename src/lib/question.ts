export type Difficulty = "Easy" | "Medium" | "Hard" | "Unrated";
export type PracticeStatus = "not-started" | "in-progress" | "solved" | "review";
export type SheetVisibility = "private" | "public";
export type SheetPermissionLevel = "viewer" | "editor" | "blocked";

export interface Sheet {
  id: string;
  owner_id: string | null;
  name: string;
  description: string;
  visibility: SheetVisibility;
  is_system: boolean;
  system_key: string | null;
  archived_at: string | null;
}

export interface SheetModule {
  id: string;
  sheet_id: string;
  name: string;
  sort_order: number;
  archived_at: string | null;
}

export interface SheetPermission {
  sheet_id: string;
  user_id: string;
  user_email: string;
  permission: SheetPermissionLevel;
}

export interface Question {
  id: string;
  sheet_id?: string;
  archived_at?: string | null;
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

export interface PracticeRecord {
  id: string;
  status: PracticeStatus;
  attempts: number;
  confidence: number;
  notes: string;
  lastPracticed: string;
  practiceDates: string[];
  nextReview: string;
  leetcodeSlug: string;
}
