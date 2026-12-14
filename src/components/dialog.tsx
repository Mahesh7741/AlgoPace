"use client";

import { useEffect, useRef } from "react";

interface DialogProps {
  open: boolean;
  className?: string;
  closeLabel: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function Dialog({ open, className = "", closeLabel, onClose, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={`question-dialog ${className}`.trim()}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <form method="dialog" className="dialog-close-form"><button className="dialog-close" type="button" aria-label={closeLabel} onClick={onClose}>×</button></form>
      {children}
    </dialog>
  );
}
