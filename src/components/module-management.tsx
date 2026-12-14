"use client";

import { useState, type FormEvent } from "react";
import type { SheetModule } from "../lib/question";

interface ModuleManagementProps {
  modules: SheetModule[];
  onCreate: (name: string, order: number) => Promise<void>;
  onUpdate: (id: string, name: string, order: number) => Promise<void>;
  onArchive: (id: string, archived: boolean) => Promise<void>;
}

export function ModuleManagement({ modules, onCreate, onUpdate, onArchive }: ModuleManagementProps) {
  const [moduleId, setModuleId] = useState("");
  const [name, setName] = useState("");
  const [order, setOrder] = useState(modules.filter((module) => !module.archived_at).length);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  function clearForm() {
    setModuleId("");
    setName("");
    setOrder(modules.filter((module) => !module.archived_at).length);
    setMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !Number.isInteger(order) || order < 0) {
      setMessage("Enter a module name and a valid non-negative order.");
      return;
    }

    setMessage("");
    setSaving(true);
    try {
      if (moduleId) await onUpdate(moduleId, trimmedName, order);
      else await onCreate(trimmedName, order);
      clearForm();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="management-section">
      <h3>Modules</h3>
      <form className="management-form compact-management-form" onSubmit={(event) => void submit(event)}>
        <label className="form-field">Module name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required placeholder="e.g. Graphs" />
        </label>
        <label className="form-field">Order
          <input value={order} onChange={(event) => setOrder(Number(event.target.value))} type="number" min={0} step={1} required />
        </label>
        <div className="management-actions">
          <button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? "Saving…" : moduleId ? "Update module" : "Save module"}</button>
          <button className="button button-quiet button-small" type="button" onClick={clearForm}>Clear</button>
        </div>
        <span className="management-message" role="status" aria-live="polite">{message}</span>
      </form>
      <div className="management-list">
        {modules.map((module) => (
          <article className="management-item" key={module.id}>
            <div className="management-item-copy"><strong>{module.name}</strong><span>Order {module.sort_order}{module.archived_at ? " · Archived" : ""}</span></div>
            <div className="management-actions">
              <button
                className="button button-outline button-small"
                type="button"
                onClick={() => {
                  setModuleId(module.id);
                  setName(module.name);
                  setOrder(module.sort_order);
                  setMessage("");
                }}
              >
                Edit
              </button>
              <button
                className="button button-quiet button-small"
                type="button"
                onClick={() => void onArchive(module.id, !module.archived_at).catch((error: unknown) =>
                  setMessage(error instanceof Error ? error.message : String(error)))}
              >
                {module.archived_at ? "Restore" : "Archive"}
              </button>
            </div>
          </article>
        ))}
        {modules.length === 0 && <p className="empty-note compact-empty">Add your first module above.</p>}
      </div>
    </section>
  );
}
