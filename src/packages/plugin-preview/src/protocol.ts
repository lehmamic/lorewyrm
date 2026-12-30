import type { CharacterDraft, ContentPackManifest, Entry, PluginBundle } from '@lorewyrm/plugin-api';

// A character in an open workflow: what output() answers then, and what --character can read.
export type PreviewDraftFile = {
  workflow: string;
  // Missing for the first step.
  step?: string;
  name?: string;
  // The draft of the workflow.
  character: CharacterDraft;
  // The character before the workflow, missing while it is created.
  finished?: CharacterDraft;
};

export type PreviewCharacter = {
  // Stable for the same plugin folder, part of the address and of file names.
  id: string;
  label: string;
  // Replaced entry ids are already renamed (withoutReplacedIds).
  draft: CharacterDraft;
  // Set for a draft file: draft is then its character, and the page resumes this workflow.
  open?: Omit<PreviewDraftFile, 'character'>;
  // When set, the page migrates the draft from this version before it shows it.
  fromVersion: string | null;
};

export type PreviewEntries = {
  originalLanguage: string;
  entries: Entry[];
  // Names for values and uses, of a content pack.
  values?: ContentPackManifest['values'];
};

export type LoadedPackage = {
  revision: number;
  bundle: PluginBundle;
  // compendium/ of the plugin first, then every --with. A later entry with the same id wins.
  compendium: PreviewEntries[];
  // The first one is the default.
  characters: PreviewCharacter[];
};

export type BuildStatus = { kind: 'running' } | { kind: 'done' } | { kind: 'failed'; message: string };

// loaded is the last good build.
export type PreviewState = { build: BuildStatus; loaded: LoadedPackage | null };

export type PluginProblem = { revision: number; operation: string; detail: string };

// GET, answers PreviewState as JSON.
export type PreviewStatePath = '/state';

// GET, server-sent events. Every message means "read the state again"; one is sent on connect.
export type PreviewEventsPath = '/events';

export type PreviewEvent = { kind: 'changed' };

// POST of a PluginProblem as application/json, answers 204.
export type PreviewProblemsPath = '/problems';

// language is 'de' or 'en', tab is missing for the first tab; workflow and step follow what the page shows.
export type PreviewAddressParameters = {
  character: 'character';
  tab: 'tab';
  actions: 'actions';
  entries: 'entries';
  language: 'language';
  workflow: 'workflow';
  step: 'step';
  // Hides the bar of the preview, for screenshots.
  picture: 'picture';
};

export type PreviewPictureValue = '1';

export type PreviewStartTab = '_start';

// The value of character for an empty character.
export type PreviewNewCharacter = '_new';

export type PreviewWorkflow = { id: string; step: string; steps: { id: string; label: string }[] };

// The visible names of these buttons in the shown language.
export type PreviewControls = { next: string; back: string; finish: string; choose: string; cancel: string };

export type PreviewReport =
  | { kind: 'loading' }
  // tabs is empty while a workflow is open.
  | { kind: 'ready'; tabs: string[]; workflow: PreviewWorkflow | null; controls: PreviewControls }
  | { kind: 'failed'; message: string };

export type PreviewView = { language?: 'de' | 'en'; picture?: boolean };

// Nothing here chooses anything, that is what the page is for.
export type PreviewActions = {
  // The report is loading until the asked view is shown.
  show: (view: PreviewView) => void;
  // The next rolls of a workflow give these totals in order.
  queueDice: (totals: number[]) => void;
  output: () => CharacterDraft | PreviewDraftFile;
};

export type PreviewWindow = { lorewyrmPreview?: PreviewReport; lorewyrmPreviewActions?: PreviewActions };

// Relative to the folder of the built page.
export type PreviewWorkerFile = 'assets/plugin-worker.js';

// Content-Security-Policy of every answer but the worker file.
export type PreviewPagePolicy = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:";

// Content-Security-Policy of the worker file: the plugin host evaluates the plugin.
export type PreviewWorkerPolicy = "default-src 'none'; script-src 'self' 'unsafe-eval'";
