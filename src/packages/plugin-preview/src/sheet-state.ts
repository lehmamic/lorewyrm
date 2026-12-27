import type { PreviewWorkflow } from './protocol';

export type SheetState =
  | { kind: 'calculating'; view: string }
  | { kind: 'shown'; view: string; tabs: string[]; workflow: PreviewWorkflow | null }
  | { kind: 'failed'; view: string; message: string };
