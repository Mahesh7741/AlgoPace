"use client";

import type { PracticeRecord, Question, SheetModule } from "../lib/question";
import { recordFor } from "../lib/dashboard";
import type { WorkspaceView } from "./app-shell";

interface QuestionListProps {
  view: Exclude<WorkspaceView, "overview">;
  topic: string;
  modules: SheetModule[];
  questions: Question[];
  totalQuestionCount: number;
  records: Record<string, PracticeRecord>;
  search: string;
  moduleFilter: string;
  statusFilter: string;
  difficultyFilter: string;
  onSearch: (value: string) => void;
  onModuleFilter: (value: string) => void;
  onStatusFilter: (value: string) => void;
  onDifficultyFilter: (value: string) => void;
  onClear: () => void;
  onOpenQuestion: (id: string) => void;
}

const statusLabels: Record<PracticeRecord["status"], string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  solved: "Solved",
  review: "Needs review",
};

function leetcodeUrl(question: Question, record: PracticeRecord) {
  return record.leetcodeSlug
    ? `https://leetcode.com/problems/${encodeURIComponent(record.leetcodeSlug)}/`
    : question.leetcode_url;
}

export function QuestionList({
  view,
  topic,
  modules,
  questions,
  totalQuestionCount,
  records,
  search,
  moduleFilter,
  statusFilter,
  difficultyFilter,
  onSearch,
  onModuleFilter,
  onStatusFilter,
  onDifficultyFilter,
  onClear,
  onOpenQuestion,
}: QuestionListProps) {
  const title = view === "review" ? "Review queue" : topic || "Practice list";
  const subtitle = view === "review"
    ? "Revisit questions you marked for review or that are due for a refresh."
    : "Choose a question, give it an honest attempt, and log what you learned.";

  return (
    <section className="view">
      <div className="list-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> Your question bank</div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <span className="catalog-count">{totalQuestionCount} questions in your sheet</span>
      </div>
      <div className="list-toolbar">
        <label className="search-box"><span aria-hidden="true">⌕</span>
          <input type="search" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search questions or topics..." autoComplete="off" />
        </label>
        <select aria-label="Filter by module" value={moduleFilter} onChange={(event) => onModuleFilter(event.target.value)}>
          <option value="">All modules</option>
          {modules.filter((module) => !module.archived_at).map((module) => <option key={module.name} value={module.name}>{module.name}</option>)}
        </select>
        <select aria-label="Filter by status" value={statusFilter} onChange={(event) => onStatusFilter(event.target.value)}>
          <option value="">All statuses</option>
          <option value="not-started">Not started</option>
          <option value="in-progress">In progress</option>
          <option value="solved">Solved</option>
          <option value="review">Needs review</option>
        </select>
        <select aria-label="Filter by difficulty" value={difficultyFilter} onChange={(event) => onDifficultyFilter(event.target.value)}>
          <option value="">All levels</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
          <option value="Unrated">Unrated</option>
        </select>
      </div>
      <div className="list-meta">
        <span>{questions.length} question{questions.length === 1 ? "" : "s"}</span>
        <button className="text-button" type="button" onClick={onClear}>Clear filters</button>
      </div>
      <div className="question-list">
        {questions.map((question, index) => {
          const record = recordFor(records, question.id);
          const externalUrl = leetcodeUrl(question, record);
          return (
            <article className="question-card" key={question.id}>
              <span className="question-index">{String(index + 1).padStart(2, "0")}</span>
              <div className="question-info">
                <h2 className="question-title" title={question.title}>{question.title}</h2>
                <div className="question-subtitle"><span>{question.topic}</span><i className="separator">·</i><span>{record.attempts} attempt{record.attempts === 1 ? "" : "s"}</span></div>
              </div>
              <span className={`difficulty-tag ${question.difficulty.toLowerCase()}`}>{question.difficulty}</span>
              <span className={`status-tag ${record.status === "in-progress" ? "in-progress" : record.status}`}>{statusLabels[record.status]}</span>
              <a className="question-open leetcode-list-link" href={externalUrl} target="_blank" rel="noopener noreferrer">LeetCode ↗</a>
              <button className="question-open" type="button" onClick={() => onOpenQuestion(question.id)}>Practice</button>
            </article>
          );
        })}
      </div>
      {questions.length === 0 && (
        <div className="empty-state"><span>⌕</span><h2>No questions found</h2><p>Try a different search or clear your filters.</p></div>
      )}
    </section>
  );
}
