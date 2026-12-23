import { CliError, script } from './cli.ts';
import { type Instance, localUrl } from './instance.ts';
import { parsePerson } from './issuer.ts';
import type { DriveReport } from './report.ts';

async function ask(what: string, url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init).catch((error: Error) => {
    throw new CliError(`${what} does not answer: ${error.message}`, `Run: ${script} doctor`);
  });
  if (response.status >= 500) {
    const log = what === 'The server' ? 'server' : 'harness';
    throw new CliError(
      `${what} answered ${response.status}: ${await response.text()}`,
      `Look at: ${script} logs ${log}`,
    );
  }
  return response;
}

export async function accessToken({ ports }: Instance, person: string): Promise<string> {
  const url = `${localUrl(ports.harness)}/verify/token?person=${parsePerson(person)}`;
  return (await ask('The harness', url)).text();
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

export async function drive({ ports }: Instance, feature: string, person: string, steps: string): Promise<DriveReport> {
  const body = JSON.stringify({ feature: checkFeatureName(feature), person: parsePerson(person), script: steps });
  const response = await ask('The harness', `${localUrl(ports.harness)}/verify/drive`, { method: 'POST', body });
  return (await response.json()) as DriveReport;
}

export async function askApi(instance: Instance, person: string, query: string, variables: object = {}) {
  const response = await ask('The server', `${localUrl(instance.ports.server)}/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await accessToken(instance, person)}` },
    body: JSON.stringify({ query, variables }),
  });
  const answer = (await response.json()) as { data?: Record<string, unknown>; errors?: unknown[] };
  return { answer, isOk: response.ok && !answer.errors };
}
