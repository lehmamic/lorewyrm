import type { Page } from '@playwright/test';

import type { McpClient } from './api.ts';
import { CliError } from './cli.ts';
import type { Recorder } from './recorder.ts';

export const surfaceNames = ['web', 'studio'] as const;
export type SurfaceName = (typeof surfaceNames)[number];

// What differs between the web app in a browser and the Studio in Electron. The pages are the same.
export type Surface = {
  name: SurfaceName;
  page: Page;
  recorder: Recorder;
  open: (path: string) => Promise<void>;
  resize: (width: number, height: number) => Promise<void>;
  // The widths at which "page" looks for sideways scrolling.
  layoutWidths: readonly number[];
  setOffline: (isOffline: boolean) => Promise<void>;
  countPrintedPages?: (format: 'A4' | 'Letter') => Promise<number>;
  // Before and after the click on "Sign in".
  prepareSignIn: () => Promise<void>;
  chooseIdentity: () => Promise<void>;
  agent?: () => Promise<McpClient[]>;
};

export function parseSurface(name: string): SurfaceName {
  const found = surfaceNames.find((surface) => surface === name);
  if (!found) {
    throw new CliError(`The app does not run on "${name}".`, `Use --on ${surfaceNames.join(' or --on ')}.`, {
      exitCode: 2,
    });
  }
  return found;
}

export function parseUpdate(update: string | undefined, surface: SurfaceName): string | undefined {
  if (update === undefined) {
    return undefined;
  }
  if (surface !== 'studio') {
    throw new CliError(
      'Only the Studio has updates.',
      'Use --on studio, or a block "on studio with update <version>".',
      {
        exitCode: 2,
      },
    );
  }
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(update)) {
    throw new CliError(`"${update}" is not a version.`, 'Use a version such as 9.9.0.', { exitCode: 2 });
  }
  return update;
}
