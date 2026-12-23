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
