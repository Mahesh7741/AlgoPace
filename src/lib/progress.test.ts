import { describe, expect, it } from "vitest";
import { dueQuestions, nextReviewDate } from "./progress";
import type { PracticeRecord, Question } from "./question";

const question = (id: string): Question => ({
  id,
  title: id,
  topic: "Arrays",
  difficulty: "Easy",
  question: "",
  approach: "",
  solution: "",
  time_complexity: "",
  space_complexity: "",
  source_path: `${id}.cpp`,
  leetcode_slug: "",
  leetcode_url: "",
});

const record = (id: string, status: PracticeRecord["status"], nextReview = ""): PracticeRecord => ({
  id,
  status,
  attempts: 1,
  confidence: 3,
  notes: "",
  lastPracticed: "",
  practiceDates: [],
  nextReview,
  leetcodeSlug: "",
});

describe("practice review scheduling", () => {
  it("uses confidence-based review intervals and crosses month boundaries", () => {
    const from = new Date(2026, 11, 31, 12);

    expect(nextReviewDate(1, from)).toBe("2027-01-01");
    expect(nextReviewDate(3, from)).toBe("2027-01-03");
    expect(nextReviewDate(5, from)).toBe("2027-01-07");
  });

  it("includes manually queued and date-due questions only", () => {
    const questions = ["manual", "due", "later", "unsolved"].map(question);
    const records = {
      manual: record("manual", "review"),
      due: record("due", "solved", "2026-12-14"),
      later: record("later", "solved", "2026-12-15"),
      unsolved: record("unsolved", "in-progress"),
    };

    expect(dueQuestions(questions, records, "2026-12-14").map((item) => item.id)).toEqual(["manual", "due"]);
  });
});
