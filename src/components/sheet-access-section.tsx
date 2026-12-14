"use client";

import { useState, type FormEvent } from "react";
import type { Sheet, SheetPermission, SheetPermissionLevel, SheetVisibility } from "../lib/question";

interface SheetAccessSectionProps {
  sheet: Sheet;
  permissions: SheetPermission[];
  canManage: boolean;
  onUpdate: (values: { name: string; description: string; visibility: SheetVisibility }) => Promise<void>;
  onGrant: (email: string, level: SheetPermissionLevel) => Promise<void>;
  onRevoke: (userId: string) => Promise<void>;
}

export function SheetAccessSection({ sheet, permissions, canManage, onUpdate, onGrant, onRevoke }: SheetAccessSectionProps) {
  const [settingsMessage, setSettingsMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingPermission, setSavingPermission] = useState(false);

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setSettingsMessage("");
    setSavingSettings(true);
    try {
      await onUpdate({
        name: String(values.get("name") || "").trim(),
        description: String(values.get("description") || "").trim(),
        visibility: String(values.get("visibility")) === "public" ? "public" : "private",
      });
    } catch (error) {
      setSettingsMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSavingSettings(false);
    }
  }

  async function savePermission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email") || "").trim();
    const selected = String(values.get("permission"));
    const level: SheetPermissionLevel = selected === "editor" || selected === "blocked" ? selected : "viewer";
    setShareMessage("");
    setSavingPermission(true);
    try {
      await onGrant(email, level);
      form.reset();
    } catch (error) {
      setShareMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSavingPermission(false);
    }
  }

  if (!canManage || sheet.is_system) {
    return <p className="sheet-access-note">{sheet.is_system ? "Default sheet · Admin-managed" : "You can edit this sheet as a collaborator."}</p>;
  }

  return (
    <>
      <form className="management-form" onSubmit={(event) => void saveSettings(event)}>
        <h3>Sheet settings</h3>
        <label className="form-field">Name<input name="name" maxLength={100} required defaultValue={sheet.name} /></label>
        <label className="form-field">Description<input name="description" maxLength={300} defaultValue={sheet.description} /></label>
        <label className="form-field">Visibility
          <select name="visibility" defaultValue={sheet.visibility}>
            <option value="private">Private</option>
            <option value="public">Public — visible to signed-in users</option>
          </select>
        </label>
        <button className="button button-primary button-small" type="submit" disabled={savingSettings}>
          {savingSettings ? "Saving…" : "Save sheet settings"}
        </button>
        <span className="management-message" role="status" aria-live="polite">{settingsMessage}</span>
      </form>

      <section className="management-section">
        <h3>Share with specific users</h3>
        <p className="management-help">Private sheets are visible only to invited users. Public sheets are visible to signed-in users unless blocked here. Viewers can practice; editors can also change this sheet.</p>
        <form className="share-form" onSubmit={(event) => void savePermission(event)}>
          <label className="form-field">Account email<input name="email" type="email" required autoComplete="email" placeholder="person@example.com" /></label>
          <label className="form-field">Permission
            <select name="permission" defaultValue="viewer">
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
              <option value="blocked">Block access</option>
            </select>
          </label>
          <button className="button button-primary button-small" type="submit" disabled={savingPermission}>
            {savingPermission ? "Saving…" : "Save permission"}
          </button>
          <span className="management-message" role="status" aria-live="polite">{shareMessage}</span>
        </form>
        <div className="management-list">
          {permissions.map((permission) => {
            const label = permission.permission === "blocked" ? "Blocked" : permission.permission === "editor" ? "Editor" : "Viewer";
            const action = permission.permission === "blocked"
              ? sheet.visibility === "public" ? "Allow viewing" : "Remove block"
              : sheet.visibility === "public" ? "Block viewing" : "Remove access";
            return (
              <article className="management-item" key={permission.user_id}>
                <div className="management-item-copy"><strong>{permission.user_email}</strong><span>{label}</span></div>
                <button
                  className="button button-quiet button-small"
                  type="button"
                  onClick={() => {
                    if (sheet.visibility === "public" && permission.permission !== "blocked") {
                      void onGrant(permission.user_email, "blocked").catch((error: unknown) =>
                        setShareMessage(error instanceof Error ? error.message : String(error)));
                    } else {
                      void onRevoke(permission.user_id).catch((error: unknown) =>
                        setShareMessage(error instanceof Error ? error.message : String(error)));
                    }
                  }}
                >
                  {action}
                </button>
              </article>
            );
          })}
          {permissions.length === 0 && <p className="empty-note compact-empty">No user-specific permissions yet.</p>}
        </div>
      </section>
    </>
  );
}
