import { randomUUID } from 'node:crypto';
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';

import { _electron as electron, type ElectronApplication } from '@playwright/test';

import { createMcpClient, type McpClient } from './api.ts';
import { studioMain, studioRoot } from './instance.ts';
import type { Person } from './issuer.ts';
import { createRecorder } from './recorder.ts';
import type { Surface } from './surface.ts';

// Fixed in src/studio/src/main/studio-config.ts, because Keycloak only accepts known addresses.
const signInPort = 47_813;

const standInPictures = 20;
const standInPicture = join(studioRoot, 'build/icon.png');

type StudioOptions = {
  person: Person;
  issuer: string;
  serverUrl: string;
  webUrl: string;
  userData: string;
  downloads: string;
  log: string;
  update?: string;
};
type StudioEvent =
  | { kind: 'message'; text: string }
  | { kind: 'request'; id: number; method: string; url: string; body: string }
  | { kind: 'response'; id: number; result: string };

type McpConfiguration = { mcpServers: Record<string, { url: string; headers: Record<string, string> }> };

// The same file the agent reads: the proxy to the server and the tools that steer the app.
async function findAgent(userData: string): Promise<McpClient[]> {
  const sessions = join(userData, 'agents/sessions');
  const files = existsSync(sessions)
    ? readdirSync(sessions)
        .map((id) => join(sessions, id, 'mcp.json'))
        .filter((file) => existsSync(file))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
    : [];
  if (!files[0]) {
    return [];
  }
  const { mcpServers } = JSON.parse(readFileSync(files[0], 'utf8')) as McpConfiguration;
  return Object.values(mcpServers).map(({ url, headers }) =>
    createMcpClient((init) => fetch(url, { ...init, headers: { ...init.headers, ...headers } })),
  );
}

export function prepareStandInPictures(userData: string): void {
  const pictures = join(userData, 'agents/codex/generated_images');
  mkdirSync(pictures, { recursive: true, mode: 0o700 });
  for (let left = readdirSync(pictures).length; left < standInPictures; left += 1) {
    const folder = join(pictures, randomUUID());
    mkdirSync(folder);
    copyFileSync(standInPicture, join(folder, 'picture.png'));
  }
}

export function readStandInPrompt(userData: string): string | undefined {
  const file = join(userData, 'agents/codex/verify-prompt.txt');
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
}

function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
  });
}

export async function waitForFreeSignInPort({ port = signInPort, timeout = 120_000 } = {}) {
  const deadline = Date.now() + timeout;
  while (!(await isPortFree(port))) {
    if (Date.now() >= deadline) {
      throw new Error(`Port ${port} is in use: another Studio on this computer is signing in at the moment.`);
    }
    await setTimeout(500);
  }
}

function switchOffAutomaticUpdates(userData: string): () => void {
  const file = join(userData, 'updates.json');
  const before = existsSync(file) ? readFileSync(file) : undefined;
  writeFileSync(file, JSON.stringify({ isAutomatic: false, channel: 'stable' }));
  return () => (before ? writeFileSync(file, before) : rmSync(file, { force: true }));
}

export function expectDisplay(
  platform: NodeJS.Platform = process.platform,
  { DISPLAY, WAYLAND_DISPLAY }: NodeJS.ProcessEnv = process.env,
) {
  if (platform === 'linux' && !DISPLAY && !WAYLAND_DISPLAY) {
    throw new Error(
      'The Studio needs a display on Linux, and "launch" found none. Run "Xvfb :99 &" and "export DISPLAY=:99", then "cleanup" and "launch".',
    );
  }
}

export async function openStudioSurface(
  options: StudioOptions,
): Promise<{ app: ElectronApplication; surface: Surface }> {
  const { person, issuer, serverUrl, webUrl, userData, downloads, log, update } = options;
  expectDisplay();
  mkdirSync(userData, { recursive: true });
  prepareStandInPictures(userData);
  const restoreUpdateSettings = update ? switchOffAutomaticUpdates(userData) : undefined;
  const { ELECTRON_RENDERER_URL: _, DM_STUDIO_UPDATE_FAKE: __, ...environment } = process.env;
  const app = await electron.launch({
    executablePath: createRequire(join(studioRoot, 'package.json'))('electron') as string,
    args: [
      '-r',
      join(import.meta.dirname, 'studio-stand-ins.cjs'),
      studioMain,
      `--user-data-dir=${userData}`,
      '--lang=en-US',
      // As in the headless browser of the web app, so that a size leaves the page the same room on both.
      '--hide-scrollbars',
    ],
    cwd: studioRoot,
    env: {
      ...(environment as Record<string, string>),
      DMTOOL_ISSUER: issuer,
      DMTOOL_API_URL: serverUrl,
      DMTOOL_WEB_URL: webUrl,
      // A hidden window paints nothing on Linux, so a screenshot would wait forever.
      DM_STUDIO_HIDDEN: process.platform === 'linux' ? '0' : '1',
      ...(update ? { DM_STUDIO_UPDATE_FAKE: update } : {}),
      // Never the real agents of this computer or ~/.lorewyrm.
      DM_STUDIO_AGENT_PATH: join(import.meta.dirname, 'fake-agents'),
      DM_STUDIO_AGENT_WORKSPACE: join(userData, 'agent-workspace'),
      VERIFY_STUDIO: JSON.stringify({ issuer, serverUrl, person, downloads }),
    },
    timeout: 30_000,
  });
  app.process().stderr?.on('data', (chunk: Buffer) => appendFileSync(log, chunk));
  if (restoreUpdateSettings) {
    app.on('close', restoreUpdateSettings);
  }

  const page = await app.firstWindow({ timeout: 30_000 });
  const recorder = createRecorder(page);
  // The Studio talks to the server in its main process, which the window does not see.
  app.on('console', (message) => {
    const text = message.text();
    if (!text.startsWith('verify:')) {
      recorder.addMessage({ type: message.type(), text, url: 'main process' });
      return;
    }
    const event = JSON.parse(text.slice('verify:'.length)) as StudioEvent;
    if (event.kind === 'message') {
      recorder.addMessage({ type: 'studio', text: event.text });
    } else if (event.kind === 'request') {
      recorder.begin(event.id, event.method, event.url, event.body);
    } else {
      recorder.finish(event.id, event.result);
    }
  });

  const resize = async (width: number, height: number) => {
    await app.evaluate(
      ({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height),
      { width, height },
    );
    await page.waitForFunction((expected) => innerWidth === expected, width);
  };
  await resize(1440, 900);
  const surface: Surface = {
    name: 'studio',
    page,
    recorder,
    open: async (path) => {
      await page.goto(`${page.url().split('#')[0]}#${path}`);
      await page.reload();
    },
    resize,
    layoutWidths: [1024],
    setOffline: async (isOffline) => {
      await app.evaluate((_, value) => {
        (globalThis as { verifyOffline?: boolean }).verifyOffline = value;
      }, isOffline);
      await page.context().setOffline(isOffline);
    },
    agent: () => findAgent(userData),
    agentPrompt: () => readStandInPrompt(userData),
    prepareSignIn: () => waitForFreeSignInPort(),
    // Done by studio-stand-ins.cjs, when the Studio opens the browser.
    chooseIdentity: async () => undefined,
  };
  return { app, surface };
}
