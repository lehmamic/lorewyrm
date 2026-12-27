import type { CharacterDraft, Entry, PluginBundle } from '@lorewyrm/plugin-api';

export type PreviewCharacter = {
  // Stable for the same plugin folder, part of the address and of file names.
  id: string;
  label: string;
  // Replaced entry ids are already renamed (withoutReplacedIds).
  draft: CharacterDraft;
  // When set, the page migrates the draft from this version before it shows it.
  fromVersion: string | null;
};

export type PreviewEntries = { originalLanguage: string; entries: Entry[] };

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

// language is 'de' or 'en', tab is missing for the first tab.
export type PreviewAddressParameters = {
  character: 'character';
  tab: 'tab';
  actions: 'actions';
  entries: 'entries';
  language: 'language';
  // Hides the bar of the preview, for screenshots.
  picture: 'picture';
};

export type PreviewPictureValue = '1';

export type PreviewStartTab = '_start';

export type PreviewReport =
  { kind: 'loading' } | { kind: 'ready'; tabs: string[] } | { kind: 'failed'; message: string };

export type PreviewWindow = { lorewyrmPreview?: PreviewReport };

// Relative to the folder of the built page.
export type PreviewWorkerFile = 'assets/plugin-worker.js';

// Content-Security-Policy of every answer but the worker file.
export type PreviewPagePolicy = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:";

// Content-Security-Policy of the worker file: the plugin host evaluates the plugin.
export type PreviewWorkerPolicy = "default-src 'none'; script-src 'self' 'unsafe-eval'";
