"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { PracticeRecord, PracticeStatus, Question } from "../lib/question";
import { localDateKey, nextReviewDate } from "../lib/progress";
import { extractLeetcodeSlug } from "../lib/leetcode";
import { Dialog } from "./dialog";

const statusLabels: Record<PracticeStatus, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  solved: "Solved",
  review: "Needs review",
};

interface QuestionPracticeDialogProps {
  question: Question | null;
  record: PracticeRecord;
  open: boolean;
  onClose: () => void;
  onSave: (record: PracticeRecord, message: string) => Promise<void>;
  onSaveMapping: (record: PracticeRecord) => Promise<void>;
}

function practiceDates(record: PracticeRecord) {
  return [...new Set([...(record.practiceDates || (record.lastPracticed ? [record.lastPracticed] : [])), localDateKey()])];
}

export function QuestionPracticeDialog({
  question,
  record,
  open,
  onClose,
  onSave,
  onSaveMapping,
}: QuestionPracticeDialogProps) {
  const [mappingMessage, setMappingMessage] = useState("");
  const [mappingSaving, setMappingSaving] = useState(false);
  const [leetcodeUrl, setLeetcodeUrl] = useState("");
  const [practiceMessage, setPracticeMessage] = useState("");
  const [practiceSaving, setPracticeSaving] = useState(false);

  useEffect(() => {
    setMappingMessage("");
    setMappingSaving(false);
    setLeetcodeUrl(record.leetcodeSlug ? `https://leetcode.com/problems/${encodeURIComponent(record.leetcodeSlug)}/` : "");
    setPracticeMessage("");
    setPracticeSaving(false);
  }, [question?.id, record.leetcodeSlug]);

  if (!question) return null;

  const externalUrl = record.leetcodeSlug
    ? `https://leetcode.com/problems/${encodeURIComponent(record.leetcodeSlug)}/`
    : question.leetcode_url;
  const problemText = question.question || "No question statement was found in this file. Use the source file to review the prompt.";
  const complexity = [
    question.time_complexity && `Time: ${question.time_complexity}`,
    question.space_complexity && `Space: ${question.space_complexity}`,
  ].filter(Boolean).join(" · ");

  async function saveMapping(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("leetcode_url");
    const slug = extractLeetcodeSlug(String(value || "").trim());
    if (!slug) {
      setMappingMessage("Enter a LeetCode problem URL such as https://leetcode.com/problems/two-sum/.");
      return;
    }

    setMappingSaving(true);
    try {
      await onSaveMapping({ ...record, leetcodeSlug: slug });
      setLeetcodeUrl(`https://leetcode.com/problems/${encodeURIComponent(slug)}/`);
      setMappingMessage("Exact problem saved. Accepted submissions will now sync.");
    } catch (error) {
      setMappingMessage(`Could not save this link: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setMappingSaving(false);
    }
  }

  async function savePractice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const status = String(values.get("status")) as PracticeStatus;
    const confidence = Number(values.get("confidence"));
    const dates = practiceDates(record);
    const updated: PracticeRecord = {
      ...record,
      status,
      confidence,
      notes: String(values.get("notes") || "").trim(),
      attempts: record.attempts + 1,
      lastPracticed: localDateKey(),
      practiceDates: dates,
      nextReview: status === "solved" && confidence > 0 ? nextReviewDate(confidence) : "",
    };
    setPracticeMessage("");
    setPracticeSaving(true);
    try {
      await onSave(updated, "Practice saved. Keep showing up.");
    } catch (error) {
      setPracticeMessage(`Could not save your progress: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setPracticeSaving(false);
    }
  }

  async function logAttempt(form: HTMLFormElement, statusOverride?: PracticeStatus) {
    const values = new FormData(form);
    const selectedStatus = statusOverride || String(values.get("status")) as PracticeStatus;
    const status = selectedStatus === "not-started" ? "in-progress" : selectedStatus;
    const confidence = Number(values.get("confidence"));
    const dates = practiceDates(record);
    setPracticeMessage("");
    setPracticeSaving(true);
    try {
      await onSave({
        ...record,
        status,
        confidence,
        notes: String(values.get("notes") || "").trim(),
        attempts: record.attempts + 1,
        lastPracticed: localDateKey(),
        practiceDates: dates,
        nextReview: status === "solved" && confidence > 0 ? nextReviewDate(confidence) : "",
      }, statusOverride === "review" ? "Added to your review queue." : "Attempt logged. Progress is built one problem at a time.");
    } catch (error) {
      setPracticeMessage(`Could not save your progress: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setPracticeSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} closeLabel="Close question details">
      <div className="dialog-body">
        <div className="dialog-topline"><span>{question.topic}</span><span>·</span><span>{question.difficulty}</span><span>·</span><span>{record.attempts} attempts logged</span></div>
        <h2>{question.title}</h2>
        <div className="dialog-path">{question.source_path}</div>
        <section className="question-section"><h3>Problem</h3><div className="question-copy">{problemText}</div></section>
        <a className="button button-outline button-small leetcode-dialog-link" href={externalUrl} target="_blank" rel="noopener noreferrer">
          {record.leetcodeSlug ? "Open mapped problem on LeetCode ↗" : "Find this problem on LeetCode ↗"}
        </a>
        <form className="leetcode-mapping-form" onSubmit={(event) => void saveMapping(event)}>
          <label className="form-field">Link the exact LeetCode problem for automatic completion sync
            <input name="leetcode_url" type="text" value={leetcodeUrl} onChange={(event) => setLeetcodeUrl(event.target.value)} placeholder="https://leetcode.com/problems/two-sum/" />
          </label>
          <button className="button button-outline button-small" type="submit" disabled={mappingSaving}>
            {mappingSaving ? "Saving…" : record.leetcodeSlug ? "Update mapping" : "Save exact problem link"}
          </button>
          <span className="mapping-message" role="status" aria-live="polite">{mappingMessage}</span>
        </form>
        <form id="practice-form" onSubmit={(event) => void savePractice(event)}>
          <div className="log-form">
            <label className="form-field">Progress status
              <select name="status" defaultValue={record.status}>
                {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="form-field">How confident do you feel? (1–5)
              <select name="confidence" defaultValue={record.confidence}>
                <option value="0">Not rated yet</option>
                {[1, 2, 3, 4, 5].map((value) => (
                  <option key={value} value={value}>
                    {value} — {["", "Need to relearn", "Pretty unsure", "Getting there", "Confident", "Could teach it"][value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field notes-field">What did you learn? (private notes)
              <textarea name="notes" defaultValue={record.notes} placeholder="Pattern, snag, or key insight to remember..." />
            </label>
          </div>
          <div className="dialog-actions">
            <div className="secondary-actions">
              <button type="button" className="button button-outline button-small" disabled={practiceSaving} onClick={(event) => void logAttempt(event.currentTarget.form!)}>Log attempt</button>
              <button type="button" className="button button-outline button-small" disabled={practiceSaving} onClick={(event) => void logAttempt(event.currentTarget.form!, "review")}>Needs review</button>
            </div>
            <button type="submit" className="button button-primary button-small" disabled={practiceSaving}>{practiceSaving ? "Saving…" : "Save practice"}</button>
          </div>
          <p className="auth-message" role="status" aria-live="polite">{practiceMessage}</p>
        </form>
        {(question.approach || question.solution) && (
          <details className="solution-details">
            <summary>Reveal approach &amp; solution</summary>
            {question.approach && <section className="question-section"><h3>Approach</h3><div className="question-copy">{question.approach}</div></section>}
            {complexity && <div className="dialog-path">{complexity}</div>}
            {question.solution && <pre className="code-block">{question.solution}</pre>}
          </details>
        )}
      </div>
    </Dialog>
  );
}
