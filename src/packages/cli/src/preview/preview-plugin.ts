import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { PluginManifest, PluginPack } from '@lorewyrm/plugin-api';
import type {
  LoadedPackage,
  PluginProblem,
  PreviewNewCharacter,
  PreviewState,
} from '@lorewyrm/plugin-preview/protocol';

import { openBrowser } from '../open-browser.ts';
import { displayPath, readJson } from '../read-json.ts';
import { runAfterEveryChange } from '../run-after-every-change.ts';
import { findBrowser } from './find-browser.ts';
import { type FlowLine, parseFlow } from './flow-script.ts';
import { loadPackage, type PackageSources, readAdditions } from './load-package.ts';
import { playFlow } from './play-flow.ts';
import { parameters, type PictureLocale, pictureLocales, type Width, widths } from './preview-page.ts';
import { type PreviewServer, startPreviewServer } from './preview-server.ts';
import { printable } from './printable.ts';
import { readCharacterFile } from './read-characters.ts';
import { type Shoot, takeScreenshots } from './take-screenshots.ts';

const maxProblemsPerBuild = 20;

export type Screenshots = {
  folder: string;
  tabs: readonly string[];
  widths: readonly Width[];
  locales: readonly PictureLocale[];
};

export type PreviewOptions = PackageSources & {
  withBrowser: boolean;
  screenshots?: Screenshots;
  workflow?: string;
  // Only with workflow, several only with screenshots.
  steps?: readonly string[];
  // A script file, replaces the pictures of the sheet: screenshots then holds the views of its shots.
  flow?: string;
  output?: string;
};

const newCharacter: PreviewNewCharacter = '_new';

export type PreviewSurroundings = {
  pageFolder: string;
  signal?: AbortSignal;
  readyTimeoutMs?: number;
  maxPictureHeight?: number;
};

export function screenshotOptions(input: {
  folder: string;
  tabs?: string[];
  widths?: string[];
  locales?: string[];
}): Screenshots {
  const chosen = <T extends string>(option: string, values: string[] | undefined, known: readonly T[]): T[] => {
    const unknown = values?.find((value) => !(known as readonly string[]).includes(value));
    if (unknown !== undefined) {
      throw new Error(`Unknown ${option} "${unknown}", there are ${known.join(', ')}.`);
    }
    return values ? known.filter((value) => values.includes(value)) : [...known];
  };
  return {
    folder: input.folder,
    tabs: [...new Set(input.tabs)],
    widths: chosen('width', input.widths, Object.keys(widths) as Width[]),
    locales: chosen('locale', input.locales, pictureLocales),
  };
}

export async function previewPlugin(options: PreviewOptions, surroundings: PreviewSurroundings): Promise<void> {
  const { directory, character, additions, screenshots, flow } = options;
  const lines = flow === undefined ? undefined : readFlow(flow);
  // Without a person there is nothing to watch, and a problem of the plugin ends the command.
  const isUnattended = screenshots !== undefined || lines !== undefined;
  const system = systemOf(directory);
  if (character) {
    readCharacterFile(character, system);
  }
  // The build reads them again, and reports their problems.
  await readAdditions(additions, system, [], () => undefined);
  if (!existsSync(join(surroundings.pageFolder, 'index.html'))) {
    throw new Error(
      'The page of the preview is missing. In the repository, build it with npm run build --workspace=@lorewyrm/plugin-preview.',
    );
  }
  const executable = isUnattended ? findBrowser() : undefined;

  const stop = new AbortController();
  const abort = () => stop.abort(new Error('Stopped before the end.'));
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;
  signals.forEach((name) => process.once(name, abort));
  surroundings.signal?.addEventListener('abort', abort);

  const output = mkdtempSync(join(tmpdir(), 'lorewyrm-preview-'));
  let server: PreviewServer | undefined;
  let state: PreviewState = { build: { kind: 'running' }, loaded: null };
  const reported = new Set<string>();
  let runtimeProblem: string | undefined;

  const onProblem = ({ revision, operation, detail }: PluginProblem) => {
    const text = `The plugin failed in ${printable(operation, 40)}: ${printable(detail, 500)}`;
    if (isUnattended) {
      runtimeProblem ??= text;
      return;
    }
    const key = `${revision} ${text}`;
    if (revision === state.loaded?.revision && !reported.has(key) && reported.size < maxProblemsPerBuild) {
      reported.add(key);
      console.error(text);
    }
  };
  const show = (next: PreviewState) => {
    state = next;
    server?.changed();
  };
  const build = async () => {
    show({ build: { kind: 'running' }, loaded: state.loaded });
    try {
      const revision = (state.loaded?.revision ?? 0) + 1;
      const loaded = await loadPackage(options, { output, revision });
      reported.clear();
      show({ build: { kind: 'done' }, loaded });
      return loaded;
    } catch (error) {
      show({ build: { kind: 'failed', message: (error as Error).message }, loaded: state.loaded });
      throw error;
    }
  };

  try {
    server = await startPreviewServer({ pageFolder: surroundings.pageFolder, state: () => state, onProblem });

    if (!isUnattended) {
      const address = addressOf(server.address, options);
      console.log(`Preview: ${address}`);
      if (options.withBrowser) {
        openBrowser(address);
      }
      stop.signal.throwIfAborted();
      await runAfterEveryChange(
        directory,
        async () => {
          const { bundle, revision } = await build();
          console.log(`Loaded ${bundle.manifest.id} ${bundle.manifest.version} (build ${revision}).`);
        },
        stop.signal,
        character ? [character] : [],
      );
      return;
    }

    const loaded = await build();
    const page = {
      executable: executable!,
      address: server.address,
      readyTimeoutMs: surroundings.readyTimeoutMs,
      maxHeight: surroundings.maxPictureHeight,
      signal: stop.signal,
      throwIfPluginFailed: () => {
        if (runtimeProblem) {
          throw new Error(runtimeProblem);
        }
      },
    };
    if (lines) {
      await playFlow({
        ...page,
        file: flow!,
        lines,
        workflows: loaded.bundle.pack.workflows ?? [],
        character: loaded.characters[0]?.id,
        shots: screenshots,
        output: options.output,
      });
      return;
    }
    const shown = viewOfPictures(loaded, options);
    console.log(`Character: ${printable(shown.label, 100)} (${shown.character})`);
    const pictures = await takeScreenshots({
      ...screenshots!,
      ...page,
      character: shown.character,
      workflow: shown.workflow,
    });
    writePictures(screenshots!.folder, pictures);
    console.log(`${pictures.length} pictures written to ${displayPath(screenshots!.folder)}`);
  } finally {
    signals.forEach((name) => process.removeListener(name, abort));
    surroundings.signal?.removeEventListener('abort', abort);
    await server?.close();
    rmSync(output, { recursive: true, force: true });
  }
}

// Why: a broken manifest is a failed build, only a folder without one is no plugin at all.
function systemOf(directory: string): string | undefined {
  const manifest = join(directory, 'manifest.json');
  if (!existsSync(manifest)) {
    throw new Error(`${displayPath(directory)} is no rule plugin, manifest.json is missing.`);
  }
  try {
    return readJson<PluginManifest>(manifest).id;
  } catch {
    return undefined;
  }
}

function writePictures(folder: string, pictures: readonly { name: string; content: Buffer }[]): void {
  try {
    mkdirSync(folder, { recursive: true });
    for (const { name, content } of pictures) {
      writeFileSync(join(folder, name), content);
    }
  } catch (error) {
    throw new Error(`The pictures cannot be written to ${displayPath(folder)} (${(error as Error).message}).`, {
      cause: error,
    });
  }
}

function readFlow(file: string): FlowLine[] {
  let content: string;
  try {
    content = readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`${displayPath(file)} cannot be read (${(error as Error).message}).`, { cause: error });
  }
  return parseFlow(content, displayPath(file));
}

// Why: the page is built after the address is printed, so the kind of a workflow comes from the source.
function isCreation(directory: string, workflow: string): boolean {
  try {
    const pack = readJson<PluginPack>(join(directory, 'pack.json'));
    return pack.workflows?.some(({ id, kind }) => id === workflow && kind === 'create') ?? false;
  } catch {
    return false;
  }
}

// A workflow that creates starts with an empty character, unless a file gives its draft.
function addressOf(address: string, { directory, character, workflow, steps = [] }: PreviewOptions): string {
  const url = new URL(address);
  if (workflow !== undefined) {
    if (character === undefined && isCreation(directory, workflow)) {
      url.searchParams.set(parameters.character, newCharacter);
    }
    url.searchParams.set(parameters.workflow, workflow);
    if (steps[0] !== undefined) {
      url.searchParams.set(parameters.step, steps[0]);
    }
  }
  return url.href;
}

type ShownInPictures = { character: string; label: string; workflow: Shoot['workflow'] };

function viewOfPictures({ bundle, characters }: LoadedPackage, options: PreviewOptions): ShownInPictures {
  const { character: file, steps = [] } = options;
  const [first] = characters;
  // Why: a file in an open workflow shows that step, its picture must say so.
  const resumed = options.workflow === undefined ? first?.open : undefined;
  const id = options.workflow ?? resumed?.workflow;
  const workflows = bundle.pack.workflows ?? [];
  const found = workflows.find((candidate) => candidate.id === id);
  if (id !== undefined && !found) {
    const known = workflows.map((candidate) => candidate.id).join(', ') || 'none';
    throw new Error(`There is no workflow ${printable(id, 80)}, there are: ${printable(known, 500)}.`);
  }
  const shown = file === undefined && found?.kind === 'create' ? { id: newCharacter, label: 'New character' } : first;
  if (!shown) {
    throw new Error('There is no character: the plugin has no examples, name one with --character <file>.');
  }
  const chosen = resumed?.step !== undefined ? [resumed.step] : steps;
  return { character: shown.id, label: shown.label, workflow: id === undefined ? undefined : { id, steps: chosen } };
}
