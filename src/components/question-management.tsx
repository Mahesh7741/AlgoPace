"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Difficulty, Question, SheetModule } from "../lib/question";
import { extractLeetcodeSlug } from "../lib/leetcode";
import type { QuestionInput } from "../lib/cloud";

interface QuestionDraft {
  title: string;
  topic: string;
  difficulty: Difficulty;
  question: string;
  approach: string;
  solution: string;
  time_complexity: string;
  space_complexity: string;
  source_path: string;
  leetcode: string;
}

const blankDraft = (topic = ""): QuestionDraft => ({
  title: "",
  topic,
  difficulty: "Unrated",
  question: "",
  approach: "",
  solution: "",
  time_complexity: "",
  space_complexity: "",
  source_path: "",
  leetcode: "",
});

interface QuestionManagementProps {
  modules: SheetModule[];
  questions: Question[];
  onSave: (id: string, moduleOrder: number, input: QuestionInput) => Promise<void>;
  onArchive: (id: string, archived: boolean) => Promise<void>;
}

export function QuestionManagement({ modules, questions, onSave, onArchive }: QuestionManagementProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const activeModules = modules.filter((module) => !module.archived_at);
  const [questionId, setQuestionId] = useState("");
  const [draft, setDraft] = useState<QuestionDraft>(() => blankDraft(activeModules[0]?.name || ""));
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!draft.topic && activeModules[0]) setDraft((current) => ({ ...current, topic: activeModules[0].name }));
  }, [activeModules, draft.topic]);

  const filteredQuestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return questions.filter((question) =>
      (!moduleFilter || question.topic === moduleFilter)
      && (!query || `${question.title} ${question.topic} ${question.question}`.toLowerCase().includes(query)));
  }, [moduleFilter, questions, search]);

  function setField<K extends keyof QuestionDraft>(field: K, value: QuestionDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function clearForm() {
    setQuestionId("");
    setDraft(blankDraft(activeModules[0]?.name || ""));
    setMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const module = activeModules.find((item) => item.name === draft.topic);
    if (!draft.title.trim()) {
      setMessage("Enter a question title.");
      return;
    }
    if (!module || !draft.question.trim()) {
      setMessage("Choose a module and enter the problem statement.");
      return;
    }
    const leetcodeSlug = draft.leetcode.trim() ? extractLeetcodeSlug(draft.leetcode.trim()) : "";
    if (draft.leetcode.trim() && !leetcodeSlug) {
      setMessage("Enter a valid LeetCode problem URL or problem slug.");
      return;
    }

    const input: QuestionInput = {
      title: draft.title.trim(),
      topic: module.name,
      difficulty: draft.difficulty,
      question: draft.question.trim(),
      approach: draft.approach.trim(),
      solution: draft.solution.trim(),
      time_complexity: draft.time_complexity.trim(),
      space_complexity: draft.space_complexity.trim(),
      source_path: draft.source_path.trim(),
      leetcode_slug: leetcodeSlug,
      leetcode_url: leetcodeSlug ? `https://leetcode.com/problems/${leetcodeSlug}/` : "",
    };

    setMessage("");
    setSaving(true);
    try {
      await onSave(questionId, module.sort_order, input);
      clearForm();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  function editQuestion(question: Question) {
    setQuestionId(question.id);
    setDraft({
      title: question.title,
      topic: question.topic,
      difficulty: question.difficulty,
      question: question.question,
      approach: question.approach,
      solution: question.solution,
      time_complexity: question.time_complexity,
      space_complexity: question.space_complexity,
      source_path: question.source_path,
      leetcode: question.leetcode_slug ? `https://leetcode.com/problems/${question.leetcode_slug}/` : "",
    });
    setMessage("");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section className="management-section">
      <h3>Questions</h3>
      <form ref={formRef} className="management-form" onSubmit={(event) => void submit(event)}>
        <label className="form-field">Module
          <select value={draft.topic} onChange={(event) => setField("topic", event.target.value)} required>
            {activeModules.map((module) => <option key={module.id} value={module.name}>{module.name}</option>)}
          </select>
        </label>
        <label className="form-field">Question title
          <input value={draft.title} onChange={(event) => setField("title", event.target.value)} maxLength={200} required placeholder="e.g. Two Sum" />
        </label>
        <label className="form-field">Difficulty
          <select value={draft.difficulty} onChange={(event) => setField("difficulty", event.target.value as Difficulty)}>
            {(["Easy", "Medium", "Hard", "Unrated"] as const).map((difficulty) => <option key={difficulty}>{difficulty}</option>)}
          </select>
        </label>
        <label className="form-field">LeetCode URL or problem slug
          <input value={draft.leetcode} onChange={(event) => setField("leetcode", event.target.value)} placeholder="https://leetcode.com/problems/two-sum/" />
        </label>
        <label className="form-field management-wide">Source or reference
          <input value={draft.source_path} onChange={(event) => setField("source_path", event.target.value)} maxLength={500} placeholder="Optional file path or citation" />
        </label>
        <label className="form-field management-wide">Problem statement
          <textarea value={draft.question} onChange={(event) => setField("question", event.target.value)} required placeholder="Describe the problem and examples..." />
        </label>
        <label className="form-field management-wide">Approach
          <textarea value={draft.approach} onChange={(event) => setField("approach", event.target.value)} placeholder="Explain the key idea..." />
        </label>
        <label className="form-field management-wide">Solution
          <textarea value={draft.solution} onChange={(event) => setField("solution", event.target.value)} placeholder="Optional reference solution..." />
        </label>
        <label className="form-field">Time complexity
          <input value={draft.time_complexity} onChange={(event) => setField("time_complexity", event.target.value)} placeholder="O(n)" />
        </label>
        <label className="form-field">Space complexity
          <input value={draft.space_complexity} onChange={(event) => setField("space_complexity", event.target.value)} placeholder="O(1)" />
        </label>
        <div className="management-actions">
          <button className="button button-primary button-small" type="submit" disabled={saving || activeModules.length === 0}>
            {saving ? "Saving…" : questionId ? "Update question" : "Save question"}
          </button>
          <button className="button button-quiet button-small" type="button" onClick={clearForm}>Clear</button>
        </div>
        <span className="management-message" role="status" aria-live="polite">{message}</span>
        {activeModules.length === 0 && <p className="management-help">Add an active module before creating a question.</p>}
      </form>

      <div className="management-filter">
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a question..." aria-label="Find a question to edit" />
        <select value={moduleFilter} onChange={(event) => setModuleFilter(event.target.value)} aria-label="Filter questions by module">
          <option value="">All modules</option>
          {activeModules.map((module) => <option key={module.id} value={module.name}>{module.name}</option>)}
        </select>
        <span>{filteredQuestions.length} question{filteredQuestions.length === 1 ? "" : "s"}</span>
      </div>
      <div className="management-list">
        {filteredQuestions.map((question) => (
          <article className="management-item" key={question.id}>
            <div className="management-item-copy"><strong>{question.title}</strong><span>{question.topic} · {question.difficulty}{question.archived_at ? " · Archived" : ""}</span></div>
            <div className="management-actions">
              <button className="button button-outline button-small" type="button" onClick={() => editQuestion(question)}>Edit</button>
              <button
                className="button button-quiet button-small"
                type="button"
                onClick={() => void onArchive(question.id, !question.archived_at).catch((error: unknown) =>
                  setMessage(error instanceof Error ? error.message : String(error)))}
              >
                {question.archived_at ? "Restore" : "Archive"}
              </button>
            </div>
          </article>
        ))}
        {filteredQuestions.length === 0 && <p className="empty-note compact-empty">No questions match this filter.</p>}
      </div>
    </section>
  );
}
