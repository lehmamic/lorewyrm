import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { PluginManifest } from '@lorewyrm/plugin-api';
import type { PluginProblem, PreviewState } from '@lorewyrm/plugin-preview/protocol';

import { openBrowser } from '../open-browser.ts';
import { displayPath, readJson } from '../read-json.ts';
import { runAfterEveryChange } from '../run-after-every-change.ts';
import { findBrowser } from './find-browser.ts';
import { loadPackage, type PackageSources, readAdditions } from './load-package.ts';
import { type PreviewServer, startPreviewServer } from './preview-server.ts';
import { printable } from './printable.ts';
import { readCharacterFile } from './read-characters.ts';
import { type PictureLocale, pictureLocales, takeScreenshots, type Width, widths } from './take-screenshots.ts';

const maxProblemsPerBuild = 20;

export type Screenshots = {
  folder: string;
  tabs: readonly string[];
  widths: readonly Width[];
  locales: readonly PictureLocale[];
};

export type PreviewOptions = PackageSources & { withBrowser: boolean; screenshots?: Screenshots };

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
  const { directory, character, additions, screenshots } = options;
  const system = systemOf(directory);
  if (character) {
    readCharacterFile(character, system);
  }
  // The build reads them again, and reports their problems.
  await readAdditions(additions, system, () => undefined);
  if (!existsSync(join(surroundings.pageFolder, 'index.html'))) {
    throw new Error(
      'The page of the preview is missing. In the repository, build it with npm run build --workspace=@lorewyrm/plugin-preview.',
    );
  }
  const executable = screenshots ? findBrowser() : undefined;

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
    if (screenshots) {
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

    if (!screenshots) {
      console.log(`Preview: ${server.address}`);
      if (options.withBrowser) {
        openBrowser(server.address);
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

    const { characters } = await build();
    const [shown] = characters;
    if (!shown) {
      throw new Error('There is no character: the plugin has no examples, name one with --character <file>.');
    }
    console.log(`Character: ${printable(shown.label, 100)} (${shown.id})`);
    const pictures = await takeScreenshots({
      ...screenshots,
      executable: executable!,
      address: server.address,
      character: shown.id,
      readyTimeoutMs: surroundings.readyTimeoutMs,
      maxHeight: surroundings.maxPictureHeight,
      signal: stop.signal,
      throwIfPluginFailed: () => {
        if (runtimeProblem) {
          throw new Error(runtimeProblem);
        }
      },
    });
    writePictures(screenshots.folder, pictures);
    console.log(`${pictures.length} pictures written to ${displayPath(screenshots.folder)}`);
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
