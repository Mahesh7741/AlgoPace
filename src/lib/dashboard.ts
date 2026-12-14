import type { PracticeRecord, Question, SheetModule } from "./question";
import { localDateKey } from "./progress";

export interface ModuleStat {
  name: string;
  total: number;
  solved: number;
}

export interface ActivityDay {
  key: string;
  count: number;
  label: string;
  today: boolean;
}

export function recordFor(records: Record<string, PracticeRecord>, questionId: string): PracticeRecord {
  return records[questionId] || {
    id: questionId,
    status: "not-started",
    attempts: 0,
    confidence: 0,
    notes: "",
    lastPracticed: "",
    practiceDates: [],
    nextReview: "",
    leetcodeSlug: "",
  };
}

export function getModuleStats(
  modules: SheetModule[],
  questions: Question[],
  records: Record<string, PracticeRecord>,
): ModuleStat[] {
  const stats = new Map(modules
    .filter((module) => !module.archived_at)
    .map((module) => [module.name, { name: module.name, total: 0, solved: 0 }]));

  for (const question of questions) {
    const stat = stats.get(question.topic) || { name: question.topic, total: 0, solved: 0 };
    stat.total += 1;
    if (recordFor(records, question.id).status === "solved") stat.solved += 1;
    stats.set(question.topic, stat);
  }
  return [...stats.values()];
}

export function getActivityCounts(
  questions: Question[],
  records: Record<string, PracticeRecord>,
  now = new Date(),
  days = 7,
): ActivityDay[] {
  return Array.from({ length: days }, (_, index) => {
    const offset = days - 1 - index;
    const date = new Date(now);
    date.setDate(now.getDate() - offset);
    const key = localDateKey(date);
    const count = questions.filter((question) => {
      const record = recordFor(records, question.id);
      return (record.practiceDates || (record.lastPracticed ? [record.lastPracticed] : [])).includes(key);
    }).length;
    return {
      key,
      count,
      label: new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date),
      today: offset === 0,
    };
  });
}

export function getPracticeStreak(questions: Question[], records: Record<string, PracticeRecord>, now = new Date()) {
  const activeDays = new Set(questions.flatMap((question) => {
    const record = recordFor(records, question.id);
    return record.practiceDates || (record.lastPracticed ? [record.lastPracticed] : []);
  }));
  const date = new Date(now);
  if (!activeDays.has(localDateKey(date))) date.setDate(date.getDate() - 1);
  let streak = 0;
  while (activeDays.has(localDateKey(date))) {
    streak += 1;
    date.setDate(date.getDate() - 1);
  }
  return streak;
}

export function getPracticeDateCount(questions: Question[], records: Record<string, PracticeRecord>, date = localDateKey()) {
  return questions.filter((question) => {
    const record = recordFor(records, question.id);
    return (record.practiceDates || (record.lastPracticed ? [record.lastPracticed] : [])).includes(date);
  }).length;
}
