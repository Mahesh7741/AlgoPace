export type Difficulty = "Easy" | "Medium" | "Hard" | "Unrated";
export type PracticeStatus = "not-started" | "in-progress" | "solved" | "review";

export interface Question {
  id: string;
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
