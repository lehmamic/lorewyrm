import { CliError, script } from './cli.ts';
import { type Instance, localUrl } from './instance.ts';
import { parsePerson } from './issuer.ts';
import type { DriveReport } from './report.ts';
import type { SurfaceName } from './surface.ts';

async function ask(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init).catch((error: Error) => {
    throw new CliError(`The harness does not answer: ${error.message}`, `Run: ${script} doctor`);
  });
  if (response.status >= 500) {
    throw new CliError(`The harness failed: ${await response.text()}`, `Look at: ${script} logs harness`);
  }
  return response;
}

export async function accessToken({ ports }: Instance, person: string, guest?: string): Promise<string> {
  const query = new URLSearchParams({ person: parsePerson(person), ...(guest ? { guest } : {}) });
  return (await ask(`${localUrl(ports.harness)}/verify/token?${query}`)).text();
}

export function checkFeatureName(feature: string): string {
  if (!/^[\w-]+$/.test(feature)) {
    throw new CliError(
      `"${feature}" cannot name the evidence folder.`,
      'Use letters, digits, "-" and "_" only, such as my-change.',
      { exitCode: 2 },
    );
  }
  return feature;
}

export type Drive = { feature: string; person: string; surface: SurfaceName; update?: string; script: string };

export async function drive({ ports }: Instance, request: Drive): Promise<DriveReport> {
  checkFeatureName(request.feature);
  parsePerson(request.person);
  const body = JSON.stringify(request);
  const response = await ask(`${localUrl(ports.harness)}/verify/drive`, { method: 'POST', body });
  return (await response.json()) as DriveReport;
}

export const closeStudios = ({ ports }: Instance) =>
  ask(`${localUrl(ports.harness)}/verify/close-studios`, { method: 'POST' });
