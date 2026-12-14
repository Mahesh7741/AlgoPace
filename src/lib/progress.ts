import type { PracticeRecord, Question } from "./question";

export function localDateKey(date = new Date()) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

export function nextReviewDate(confidence: number, from = new Date()) {
  const days = confidence >= 4 ? 7 : confidence === 3 ? 3 : 1;
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

export function dueQuestions(
  questions: Question[],
  records: Record<string, PracticeRecord>,
  today = localDateKey(),
) {
  return questions.filter((question) => {
    const record = records[question.id];
    return record?.status === "review"
      || (record?.status === "solved" && Boolean(record.nextReview) && record.nextReview <= today);
  });
}
