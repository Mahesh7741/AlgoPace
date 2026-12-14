"use client";

import { useState, type FormEvent } from "react";
import type { Sheet, SheetPermission, SheetVisibility } from "../lib/question";
import { Dialog } from "./dialog";

interface SheetManagerDialogProps {
  open: boolean;
  sheets: Sheet[];
  selectedSheetId: string;
  userId: string;
  permissions: SheetPermission[];
  isAdmin: boolean;
  onClose: () => void;
  onCreate: (name: string, description: string, visibility: SheetVisibility) => Promise<void>;
  onSelect: (sheetId: string) => void;
  onEdit: (sheetId: string) => void;
}

export function SheetManagerDialog({
  open,
  sheets,
  selectedSheetId,
  userId,
  permissions,
  isAdmin,
  onClose,
  onCreate,
  onSelect,
  onEdit,
}: SheetManagerDialogProps) {
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get("name") || "").trim();
    const description = String(values.get("description") || "").trim();
    const visibility = String(values.get("visibility")) === "public" ? "public" : "private";
    if (!name) {
      setMessage("Enter a name for your sheet.");
      return;
    }

    setSaving(true);
    setMessage("");
    try {
      await onCreate(name, description, visibility);
      form.reset();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} className="management-dialog" closeLabel="Close sheet manager" onClose={onClose}>
      <div className="dialog-body">
        <div className="management-heading">
          <span className="eyebrow"><span className="eyebrow-dot" /> Your notebook collection</span>
          <h2>DSA sheets</h2>
          <p>Choose a sheet, or make one for the skills you want to practice.</p>
        </div>
        <form className="management-form" onSubmit={(event) => void submit(event)}>
          <h3>Create a sheet</h3>
          <label className="form-field">Sheet name<input name="name" maxLength={100} required placeholder="e.g. Interview preparation" /></label>
          <label className="form-field">Description<input name="description" maxLength={300} placeholder="What are you practicing?" /></label>
          <label className="form-field">Visibility
            <select name="visibility" defaultValue="private">
              <option value="private">Private</option>
              <option value="public">Public — visible to signed-in users</option>
            </select>
          </label>
          <button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? "Creating…" : "Create sheet"}</button>
          <span className="management-message" role="status" aria-live="polite">{message}</span>
        </form>
        <section className="management-section">
          <h3>Available to you</h3>
          <div className="management-list">
            {sheets.map((sheet) => {
              const isOwner = sheet.owner_id === userId;
              const isShared = !isOwner && !sheet.is_system;
              const canManage = isOwner
                || (sheet.is_system && isAdmin)
                || permissions.some((permission) => permission.sheet_id === sheet.id && permission.permission === "editor");
              const badge = sheet.is_system ? "Default sheet" : isShared ? "Shared with you" : sheet.visibility;
              return (
                <article className="management-item sheet-item" key={sheet.id}>
                  <div className="management-item-copy">
                    <strong>{sheet.name}</strong>
                    <span>{badge}{sheet.description ? ` · ${sheet.description}` : ""}</span>
                  </div>
                  <div className="management-actions">
                    <button className="button button-outline button-small" type="button" onClick={() => onSelect(sheet.id)}>
                      {sheet.id === selectedSheetId ? "Selected" : "Open"}
                    </button>
                    {canManage && <button className="button button-primary button-small" type="button" onClick={() => onEdit(sheet.id)}>Manage</button>}
                  </div>
                </article>
              );
            })}
            {sheets.length === 0 && <p className="empty-note">No sheets are available yet.</p>}
          </div>
        </section>
      </div>
    </Dialog>
  );
}
