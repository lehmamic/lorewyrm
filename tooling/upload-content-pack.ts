import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { type Zippable, zipSync } from 'fflate';

import { redirectUri, waitForAuthorizationCallback } from '../src/studio/src/main/auth/loopback-callback.ts';
import { createPkcePair, createState } from '../src/studio/src/main/auth/pkce.ts';
import { contentPackProblems } from './validate-content-pack.ts';

export type UploadTarget = { issuer: string; apiUrl: string };

export type UploadOutcome = { ok: boolean; message: string };

type ImportResult = {
  packId: string;
  version: string;
  status: string;
  added: number;
  changed: number;
  unchanged: number;
  removed: number;
};

type ProviderMetadata = { authorization_endpoint: string; token_endpoint: string };

export const maxArchiveBytes = 90 * 1024 * 1024;

const administratorRole = 'administrator';
const clientId = 'lorewyrm-studio';
const redirectPort = 47813;

const targets: Record<string, UploadTarget> = {
  local: {
    issuer: 'https://auth.lehmamic.ch/realms/lorewyrm-local',
    apiUrl: 'http://localhost:5280',
  },
  production: {
    issuer: 'https://auth.lehmamic.ch/realms/lorewyrm',
    apiUrl: 'https://lorewyrm.lehmamic.ch',
  },
};

export function uploadTarget(name: string, environment: NodeJS.ProcessEnv = process.env): UploadTarget {
  const defaults = targets[name];
  if (!defaults) {
    throw new Error(`Unknown target "${name}", use ${Object.keys(targets).join(' or ')}.`);
  }

  const target = {
    issuer: environment['DMTOOL_ISSUER'] ?? defaults.issuer,
    apiUrl: environment['DMTOOL_API_URL'] ?? defaults.apiUrl,
  };
  for (const address of [target.issuer, target.apiUrl]) {
    const { protocol, hostname } = new URL(address);
    if (protocol !== 'https:' && !(protocol === 'http:' && ['localhost', '127.0.0.1'].includes(hostname))) {
      throw new Error(`${address} must use https; plain http is only allowed for localhost.`);
    }
  }
  return target;
}

export function packArchive(directory: string): Uint8Array<ArrayBuffer> {
  const files: Zippable = { 'pack.json': readFileSync(join(directory, 'pack.json')) };
  const images = join(directory, 'images');
  if (existsSync(images)) {
    for (const entry of readdirSync(images, { withFileTypes: true }).filter((item) => item.isFile())) {
      files[`images/${entry.name}`] = [readFileSync(join(images, entry.name)), { level: 0 }];
    }
  }

  const archive = new Uint8Array(zipSync(files));
  if (archive.length > maxArchiveBytes) {
    throw new Error(
      `The archive has ${megabytes(archive.length)} MB, the server accepts ${megabytes(maxArchiveBytes)} MB.`,
    );
  }
  return archive;
}

export function isAdministrator(accessToken: string): boolean {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split('.')[1] ?? '', 'base64url').toString('utf8')) as {
      realm_access?: { roles?: string[] };
    };
    return payload.realm_access?.roles?.includes(administratorRole) ?? false;
  } catch {
    return false;
  }
}

export async function uploadArchive(
  apiUrl: string,
  accessToken: string,
  archive: Uint8Array<ArrayBuffer>,
): Promise<UploadOutcome> {
  let response: Response;
  try {
    response = await fetch(new URL('/admin/content-packs', apiUrl), {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/zip' },
      body: archive,
      redirect: 'error',
    });
  } catch (error) {
    const { cause, message } = error as Error;
    const reason = cause instanceof Error && cause.message ? cause.message : message;
    return {
      ok: false,
      message: `The connection to ${apiUrl} failed (${reason}). If the upload had already arrived, the import goes on: run the command again later, it should report "unchanged".`,
    };
  }

  const body = await response.text();
  if (response.ok) {
    const result = json<ImportResult>(body);
    return result?.status
      ? {
          ok: true,
          message: `${result.packId} ${result.version}: ${result.status} (${result.added} added, ${result.changed} changed, ${result.unchanged} unchanged, ${result.removed} removed)`,
        }
      : { ok: false, message: `${apiUrl} did not answer like the content pack endpoint. Is the server up to date?` };
  }
  return { ok: false, message: failureMessage(response.status, body) };
}

function failureMessage(status: number, body: string): string {
  const problem = json<{ detail?: string; problems?: string[] }>(body);
  switch (status) {
    case 401:
      return 'The server did not accept the sign-in (401).';
    case 403:
      return `Only users with the realm role "${administratorRole}" may upload content packs (403).`;
    case 504:
    case 524:
      return `The gateway stopped waiting (${status}), but the import goes on. Run the command again later, it should report "unchanged".`;
    default:
      return [
        `The upload failed (${status}). ${problem?.detail ?? ''}`.trim(),
        ...(problem?.problems ?? []).map((item) => `- ${item}`),
      ].join('\n');
  }
}

function json<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function signIn(issuer: string): Promise<string> {
  const discovery = await fetch(`${issuer}/.well-known/openid-configuration`);
  if (!discovery.ok) {
    throw new Error(`Keycloak is not reachable at ${issuer} (${discovery.status}).`);
  }
  const metadata = (await discovery.json()) as ProviderMetadata;
  const pkce = createPkcePair();
  const state = createState();

  const authorizationUrl = new URL(metadata.authorization_endpoint);
  authorizationUrl.search = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    scope: 'openid profile email',
    redirect_uri: redirectUri(redirectPort),
    state,
    code_challenge: pkce.challenge,
    code_challenge_method: 'S256',
  }).toString();

  const callback = waitForAuthorizationCallback(redirectPort);
  console.log(`Sign in with your browser:\n${authorizationUrl.toString()}`);
  openBrowser(authorizationUrl.toString());
  const { code, state: returnedState } = await callback;
  if (returnedState !== state) {
    throw new Error('The authorization response does not belong to this sign-in.');
  }

  const response = await fetch(metadata.token_endpoint, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(redirectPort),
      code_verifier: pkce.verifier,
    }),
  });
  if (!response.ok) {
    throw new Error(`Keycloak rejected the token request (${response.status}).`);
  }
  return ((await response.json()) as { access_token: string }).access_token;
}

function openBrowser(url: string): void {
  const [command, ...args] =
    process.platform === 'darwin'
      ? ['open', url]
      : process.platform === 'win32'
        ? ['rundll32', 'url.dll,FileProtocolHandler', url]
        : ['xdg-open', url];
  spawn(command!, args, { stdio: 'ignore', detached: true })
    .on('error', () => console.log('The browser did not open, use the address above.'))
    .unref();
}

function megabytes(bytes: number): string {
  return (bytes / 1024 / 1024).toFixed(1);
}

async function run(): Promise<void> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { target: { type: 'string', default: 'local' } },
  });
  const folder = positionals[0];
  if (!folder || positionals.length > 1) {
    throw new Error('Usage: npm run packs:upload -- <folder> [--target local|production]');
  }

  const target = uploadTarget(values.target);
  const directory = resolve(folder);
  const problems = contentPackProblems(directory);
  if (problems.length > 0) {
    throw new Error(
      `The content pack in ${directory} is invalid:\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
    );
  }

  const archive = packArchive(directory);
  const accessToken = await signIn(target.issuer);
  if (!isAdministrator(accessToken)) {
    throw new Error(
      `Your user has no realm role "${administratorRole}" in ${target.issuer}. See docs/03-content-packs.md.`,
    );
  }

  console.log(`Uploading ${megabytes(archive.length)} MB to ${target.apiUrl} …`);
  const outcome = await uploadArchive(target.apiUrl, accessToken, archive);
  if (!outcome.ok) {
    throw new Error(outcome.message);
  }
  console.log(outcome.message);
}

if (process.argv[1] === import.meta.filename) {
  try {
    await run();
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
