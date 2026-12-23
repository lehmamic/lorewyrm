import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

import { CliError, didYouMean, script } from './cli.ts';
import { closeStudios } from './client.ts';
import { readInstance, repository, verifyFolder, writeInstance } from './instance.ts';

export const smokeProjects = ['web', 'studio', 'inspect-report'];

type Test = { title: string; ok: boolean; tests: { projectName: string; status: string; results: TestRun[] }[] };
type TestRun = { errors: { message?: string }[]; attachments: { name: string; path?: string }[] };
type Suite = { file: string; specs?: (Test & { file: string; line: number })[]; suites?: Suite[] };
type Failure = { project: string; test: string; at: string; error: string; trace?: string };
type SmokeReport = { suites: Suite[]; errors: { message?: string }[] };

const allSpecs = (suite: Suite): NonNullable<Suite['specs']> => [
  ...(suite.specs ?? []),
  ...(suite.suites ?? []).flatMap(allSpecs),
];

export function readSmokeReport({ suites, errors }: SmokeReport) {
  const runs = suites
    .flatMap(allSpecs)
    .flatMap((spec) => spec.tests.map((test) => ({ ...test, title: spec.title, at: `${spec.file}:${spec.line}` })));
  const failures = runs
    .filter(({ status }) => status === 'unexpected')
    .map(({ projectName, title, at, results }): Failure => {
      const last = results.at(-1);
      return {
        project: projectName,
        test: title,
        at: `smoke/${at}`,
        error: stripVTControlCharacters(last?.errors[0]?.message ?? 'no message'),
        trace: last?.attachments.find(({ name }) => name === 'trace')?.path,
      };
    });
  return {
    passed: runs.filter(({ status }) => status === 'expected').length,
    skipped: runs.filter(({ status }) => status === 'skipped').length,
    failures,
    problems: errors.map(({ message }) => stripVTControlCharacters(message ?? 'no message')),
  };
}

function run(file: string, args: string[], env: NodeJS.ProcessEnv = {}): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      cwd: repository,
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    // Progress, so that stdout stays the result.
    child.stdout.pipe(process.stderr);
    child.on('error', reject);
    child.on('close', (code) => resolve(code ?? 1));
  });
}

export function planSmoke(projects: string[], only: string) {
  const unknown = projects.find((project) => !smokeProjects.includes(project));
  if (unknown !== undefined) {
    throw new CliError(
      `There are no smoke tests "${unknown}".${didYouMean(unknown, smokeProjects)}`,
      `Smoke tests: ${smokeProjects.join(', ')}. Without a name all of them run.`,
      { exitCode: 2 },
    );
  }
  const folder = join(
    verifyFolder,
    'evidence',
    `smoke-${new Date().toISOString().replaceAll(/[-:]/g, '').slice(0, 15)}`,
  );
  const playwright = [
    'playwright',
    'test',
    '-c',
    'smoke/playwright.config.ts',
    // Every web test has a page and a stub of its own. Those of the Studio share one window and stay in order.
    '--fully-parallel',
    '--workers=4',
    '--reporter=list,json',
    `--output=${join(folder, 'traces')}`,
    ...projects.map((project) => `--project=${project}`),
    ...(only ? ['--grep', RegExp.escape(only)] : []),
  ];
  return { folder, build: ['npm', 'run', 'build'], test: ['npx', ...playwright] };
}

export async function runSmoke({ folder, build, test }: ReturnType<typeof planSmoke>) {
  const instance = readInstance();
  if (instance) {
    // The build replaces the files that an open Studio has loaded.
    await closeStudios(instance);
  }
  const startedAt = Date.now();
  if ((await run(build[0]!, build.slice(1))) !== 0) {
    throw new CliError('The build failed.', 'Correct the code. The messages are above, on stderr.');
  }
  if (instance?.studioBuiltAt !== undefined) {
    writeInstance({ ...instance, studioBuiltAt: startedAt });
  }
  mkdirSync(folder, { recursive: true });
  const results = join(folder, 'results.json');
  await run(test[0]!, test.slice(1), { PLAYWRIGHT_JSON_OUTPUT_FILE: results });
  if (!existsSync(results)) {
    throw new CliError(
      'The smoke tests did not start.',
      `Read the messages above, on stderr. Is something missing? ${script} setup`,
    );
  }
  const report = readSmokeReport(JSON.parse(readFileSync(results, 'utf8')) as SmokeReport);
  const ok = report.failures.length === 0 && report.problems.length === 0 && report.passed > 0;
  const lines = [
    ...report.problems.map((problem) => `FAIL ${problem}`),
    ...report.failures.map(
      ({ project, test: name, at, error, trace }) =>
        `FAIL [${project}] ${name}\n     ${at}\n${error}${trace ? `\n→ npx playwright show-trace ${relative(repository, trace)}` : ''}`,
    ),
    `${report.passed} passed, ${report.failures.length} failed, ${report.skipped} skipped.`,
    `Evidence: ${folder}`,
  ];
  return { ok, text: lines.join('\n'), data: { ...report, evidence: folder } };
}
