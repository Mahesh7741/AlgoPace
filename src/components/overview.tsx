"use client";

import { useEffect, useState } from "react";
import type { PracticeRecord, Question, Sheet, SheetModule } from "../lib/question";
import { getActivityCounts, getModuleStats, getPracticeDateCount, recordFor } from "../lib/dashboard";
import { dueQuestions } from "../lib/progress";
import type { WorkspaceView } from "./app-shell";

interface OverviewProps {
  sheet: Sheet;
  modules: SheetModule[];
  questions: Question[];
  records: Record<string, PracticeRecord>;
  dailyGoal: number;
  canEditSheet: boolean;
  onDailyGoalChange: (goal: number) => void;
  onNavigate: (view: WorkspaceView) => void;
  onOpenQuestion: (questionId: string) => void;
  onManageSheet: () => void;
}

function ActivityChart({ questions, records }: Pick<OverviewProps, "questions" | "records">) {
  const activity = getActivityCounts(questions, records);
  const max = Math.max(1, ...activity.map((day) => day.count));
  const weekTotal = activity.reduce((sum, day) => sum + day.count, 0);

  return (
    <>
      <div className="activity-chart" aria-label="Practice activity over the last seven days">
        {activity.map((day) => (
          <div className={`activity-day${day.today ? " today" : ""}`} key={day.key} title={`${day.count} question${day.count === 1 ? "" : "s"} on ${day.key}`}>
            <div className="activity-bar-wrap">
              <i className="activity-bar" style={{ height: `${Math.max(4, day.count / max * 100)}%` }} />
            </div>
            <span>{day.label}</span>
          </div>
        ))}
      </div>
      <div className="activity-legend"><span><i /> Questions practiced</span><strong>{weekTotal} this week</strong></div>
    </>
  );
}

function ModuleProgress({ modules, questions, records }: Pick<OverviewProps, "modules" | "questions" | "records">) {
  const topics = getModuleStats(modules, questions, records);

  return (
    <>
      <div className="topic-progress">
        {topics.slice(0, 8).map((topic) => {
          const percent = topic.total ? Math.round(topic.solved / topic.total * 100) : 0;
          return (
            <div className="topic-progress-row" key={topic.name}>
              <strong title={topic.name}>{topic.name}</strong>
              <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
              <span>{topic.solved}/{topic.total}</span>
            </div>
          );
        })}
      </div>
      {topics.length === 0 && <div className="empty-note compact-empty">Modules will appear here after you add them to a sheet.</div>}
    </>
  );
}

export function Overview({
  sheet,
  modules,
  questions,
  records,
  dailyGoal,
  canEditSheet,
  onDailyGoalChange,
  onNavigate,
  onOpenQuestion,
  onManageSheet,
}: OverviewProps) {
  const [dateLabel, setDateLabel] = useState("Today");
  const solved = questions.filter((question) => recordFor(records, question.id).status === "solved").length;
  const total = questions.length;
  const percent = total ? Math.round(solved / total * 100) : 0;
  const todayCount = getPracticeDateCount(questions, records);
  const dueCount = dueQuestions(questions, records).length;
  const focus = questions.filter((question) => recordFor(records, question.id).status !== "solved").slice(0, 3);

  useEffect(() => {
    setDateLabel(new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date()));
  }, []);

  return (
    <section className="view">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> Your DSA journey</div>
          <h1>Small steps.<br /><span>Strong foundations.</span></h1>
          <p className="welcome-copy">Show up, solve with intention, and see your progress add up.</p>
        </div>
        <div className="date-card">
          <span className="date-sun" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="m4 17 2.8-.6L18.6 4.7a2 2 0 0 1 2.8 2.8L9.6 19.3 4 20zM6.8 16.4l2.8 2.8M16 7.3l2.8 2.8" /></svg>
          </span>
          <div><span>Today</span><strong>{dateLabel}</strong></div>
        </div>
      </div>

      {total === 0 && (
        <section className="import-banner">
          <div className="import-art"><span>✎</span></div>
          <div className="import-text">
            <span className="eyebrow">Question sheet</span>
            <h2>{sheet.is_system ? "The default sheet has no questions yet." : "This sheet is ready for questions."}</h2>
            <p>{canEditSheet ? "Add a module, then add questions to build your practice sheet." : "The sheet owner has not added any active questions yet."}</p>
          </div>
          {canEditSheet && <button className="button button-outline" type="button" onClick={onManageSheet}>Manage sheet <span>→</span></button>}
        </section>
      )}

      <section className="summary-grid" aria-label="Your progress">
        <article className="summary-card progress-summary">
          <div className="card-topline"><span>Overall progress</span><span className="summary-symbol">◌</span></div>
          <div className="summary-number"><strong>{solved}</strong><span>/ {total} questions</span></div>
          <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
          <div className="summary-foot"><span>{total ? `${total - solved} questions to keep working on` : "Add questions to this sheet to get started"}</span><span>{percent}%</span></div>
        </article>
        <article className="summary-card today-summary">
          <div className="card-topline"><span>Today’s intention</span><span className="summary-symbol">◎</span></div>
          <div className="goal-line"><strong>{todayCount}<small> / </small>{dailyGoal}</strong><span>questions practiced</span></div>
          <div className="goal-controls">
            <span className="goal-check">{todayCount >= dailyGoal ? "Commitment met. Nice work!" : `${dailyGoal - todayCount} more to meet today's goal`}</span>
            <label>Daily goal
              <select aria-label="Daily question goal" value={dailyGoal} onChange={(event) => onDailyGoalChange(Number(event.target.value))}>
                {[1, 2, 3, 5, 8].map((goal) => <option key={goal} value={goal}>{goal} / day</option>)}
              </select>
            </label>
          </div>
        </article>
        <article className="summary-card review-summary">
          <div className="card-topline"><span>Ready to revisit</span><span className="summary-symbol">↻</span></div>
          <div className="review-number"><strong>{dueCount}</strong><span>questions due</span></div>
          <p>{dueCount ? "A quick revisit will strengthen recall." : "Practice a question to build your review queue."}</p>
          <button className="text-button" type="button" onClick={() => onNavigate("review")}>Open review queue <span>→</span></button>
        </article>
      </section>

      <section className="lower-grid">
        <article className="panel focus-panel">
          <div className="panel-heading">
            <div><span className="eyebrow">A good place to begin</span><h2>Pick up your practice</h2></div>
            <button className="text-button" type="button" onClick={() => onNavigate("practice")}>See all <span>→</span></button>
          </div>
          <div className="focus-list">
            {focus.map((question, index) => {
              const record = recordFor(records, question.id);
              return (
                <div className="focus-row" key={question.id}>
                  <span className="focus-number">{String(index + 1).padStart(2, "0")}</span>
                  <div className="focus-main"><strong>{question.title}</strong><span>{question.topic} · {record.status === "in-progress" ? "In progress" : "Ready when you are"}</span></div>
                  <span className="focus-level">{question.difficulty}</span>
                  <button className="focus-open" type="button" onClick={() => onOpenQuestion(question.id)}>Open</button>
                </div>
              );
            })}
          </div>
          {focus.length === 0 && (
            <div className="empty-note">
              <span className="empty-icon">✳</span>
              <div><strong>Your next step starts here</strong><p>Choose a question to practice, or create a sheet of your own.</p></div>
            </div>
          )}
        </article>
        <article className="panel consistency-panel">
          <div className="panel-heading"><div><span className="eyebrow">Consistency, not perfection</span><h2>Your activity</h2></div><span className="activity-period">Last 7 days</span></div>
          <ActivityChart questions={questions} records={records} />
          <div className="consistency-note"><span>✦</span> A steady rhythm beats a perfect streak.</div>
        </article>
      </section>

      <section className="panel topic-progress-panel">
        <div className="panel-heading">
          <div><span className="eyebrow">The big picture</span><h2>Progress by module</h2></div>
          <button className="text-button" type="button" onClick={() => onNavigate("practice")}>Explore modules <span>→</span></button>
        </div>
        <ModuleProgress modules={modules} questions={questions} records={records} />
      </section>
    </section>
  );
}
