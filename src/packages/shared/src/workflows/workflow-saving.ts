// state is the character draft as JSON, without its additions.
export type WorkflowDraftSave = { stepId: string; state: string; name: string | null };

export type WorkflowSaving = {
  saveDraft: (draft: WorkflowDraftSave) => Promise<unknown>;
  complete: () => Promise<unknown>;
  returnToPreviousLevel?: () => Promise<unknown>;
  autosaveDelay?: number;
};
