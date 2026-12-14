"use client";

import { useEffect, useState } from "react";
import { Dialog } from "./dialog";

interface ExtensionDialogProps {
  open: boolean;
  onClose: () => void;
  onGenerate: () => Promise<string>;
}

export function ExtensionDialog({ open, onClose, onGenerate }: ExtensionDialogProps) {
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open) {
      setToken("");
      setMessage("");
    }
  }, [open]);

  async function generateToken() {
    setCreating(true);
    setMessage("Creating a one-time token…");
    try {
      const newToken = await onGenerate();
      setToken(newToken);
      setMessage("Token created. Copy it now and paste it into the extension settings. This rotates any previous token.");
    } catch (error) {
      setMessage(`Could not create pairing token: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <Dialog open={open} className="extension-dialog" closeLabel="Close extension setup" onClose={onClose}>
      <div className="dialog-body">
        <div className="eyebrow"><span className="eyebrow-dot" /> Optional browser extension</div>
        <h2>Connect LeetCode completion</h2>
        <p className="auth-subtitle">Generate a private pairing token, then paste it into the AlgoPace extension settings. The token can update your solved status and can be rotated by generating a new one.</p>
        <button className="button button-primary button-small" type="button" onClick={() => void generateToken()} disabled={creating}>
          {creating ? "Creating…" : "Generate pairing token"}
        </button>
        {token && (
          <label className="form-field extension-token-wrap">One-time token — copy it now
            <textarea value={token} readOnly />
          </label>
        )}
        <p className="auth-message" role="status" aria-live="polite">{message}</p>
        <p className="extension-note">The extension only watches for an Accepted result after you press Submit on a LeetCode problem page. No LeetCode password is requested or stored.</p>
      </div>
    </Dialog>
  );
}
