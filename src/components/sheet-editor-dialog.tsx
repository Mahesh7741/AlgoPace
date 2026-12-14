"use client";

import type { Question, Sheet, SheetModule, SheetPermission, SheetPermissionLevel, SheetVisibility } from "../lib/question";
import type { QuestionInput } from "../lib/cloud";
import { Dialog } from "./dialog";
import { ModuleManagement } from "./module-management";
import { QuestionManagement } from "./question-management";
import { SheetAccessSection } from "./sheet-access-section";

interface SheetEditorDialogProps {
  open: boolean;
  sheet: Sheet | null;
  modules: SheetModule[];
  questions: Question[];
  permissions: SheetPermission[];
  canEdit: boolean;
  canManage: boolean;
  onClose: () => void;
  onUpdateSheet: (values: { name: string; description: string; visibility: SheetVisibility }) => Promise<void>;
  onGrant: (email: string, level: SheetPermissionLevel) => Promise<void>;
  onRevoke: (userId: string) => Promise<void>;
  onCreateModule: (name: string, order: number) => Promise<void>;
  onUpdateModule: (id: string, name: string, order: number) => Promise<void>;
  onArchiveModule: (id: string, archived: boolean) => Promise<void>;
  onSaveQuestion: (id: string, moduleOrder: number, input: QuestionInput) => Promise<void>;
  onArchiveQuestion: (id: string, archived: boolean) => Promise<void>;
}

export function SheetEditorDialog({
  open,
  sheet,
  modules,
  questions,
  permissions,
  canEdit,
  canManage,
  onClose,
  onUpdateSheet,
  onGrant,
  onRevoke,
  onCreateModule,
  onUpdateModule,
  onArchiveModule,
  onSaveQuestion,
  onArchiveQuestion,
}: SheetEditorDialogProps) {
  if (!sheet) return null;

  return (
    <Dialog open={open} className="management-dialog" closeLabel="Close sheet editor" onClose={onClose}>
      <div className="dialog-body">
        <div className="management-heading">
          <span className="eyebrow"><span className="eyebrow-dot" /> Sheet workspace</span>
          <h2>{sheet.name}</h2>
          <p>Organize modules and add questions for this sheet.</p>
        </div>
        <SheetAccessSection
          sheet={sheet}
          permissions={permissions}
          canManage={canManage}
          onUpdate={onUpdateSheet}
          onGrant={onGrant}
          onRevoke={onRevoke}
        />
        {canEdit && (
          <>
            <ModuleManagement modules={modules} onCreate={onCreateModule} onUpdate={onUpdateModule} onArchive={onArchiveModule} />
            <QuestionManagement modules={modules} questions={questions} onSave={onSaveQuestion} onArchive={onArchiveQuestion} />
          </>
        )}
      </div>
    </Dialog>
  );
}
