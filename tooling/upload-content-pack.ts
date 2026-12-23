import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { type Zippable, zipSync } from 'fflate';

import { signIn, uploadTarget } from './sign-in.ts';
import { contentPackProblems } from './validate-content-pack.ts';

export { uploadTarget };

export type UploadOutcome = { ok: boolean; message: string };

type ImportResult = {
  packId: string;
  version: string;
  status: string;
  added: number;
  changed: number;
  unchanged: number;
  removed: number;
  sectionsChanged?: number;
  sectionsRemoved?: number;
};

export const maxArchiveBytes = 90 * 1024 * 1024;

const uploadRoles = ['administrator', 'package-publisher'];
const uploadRoleNames = uploadRoles.map((role) => `"${role}"`).join(' or ');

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

export function mayUpload(accessToken: string): boolean {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split('.')[1] ?? '', 'base64url').toString('utf8')) as {
      realm_access?: { roles?: string[] };
    };
    return payload.realm_access?.roles?.some((role) => uploadRoles.includes(role)) ?? false;
  } catch {
    return false;
  }
}

function sectionCounts({ sectionsChanged, sectionsRemoved }: ImportResult): string {
  return sectionsChanged === undefined || sectionsRemoved === undefined
    ? ''
    : `; book sections: ${sectionsChanged} changed, ${sectionsRemoved} removed`;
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
          message: `${result.packId} ${result.version}: ${result.status} (${result.added} added, ${result.changed} changed, ${result.unchanged} unchanged, ${result.removed} removed${sectionCounts(result)})`,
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
      return `Only users with the realm role ${uploadRoleNames} may upload content packs (403).`;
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
  if (!mayUpload(accessToken)) {
    throw new Error(
      `Your user has no realm role ${uploadRoleNames} in ${target.issuer}. See docs/03-content-packs.md.`,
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
