import { spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const architectures = ['arm64', 'x64'];
const answer = 'terminal works';
const terminalTimeoutMs = 60_000;
// Rosetta translates the x86_64 app on its first start, on a CI runner that alone takes about a minute
const processTimeoutMs = 300_000;

const startTerminal = `
const { spawn } = require(process.env.NODE_PTY_FOLDER);
const pty = spawn('/bin/echo', [${JSON.stringify(answer)}], { name: 'xterm-256color', cols: 80, rows: 24 });
let output = '';
pty.onData((data) => { output += data; });
pty.onExit(({ exitCode }) => {
  console.log(output);
  process.exit(exitCode);
});
setTimeout(() => {
  console.error('The terminal did not answer in time.');
  process.exit(1);
}, ${terminalTimeoutMs});
`;

function fileProblems(prebuilds: string): string[] {
  return architectures.flatMap((architecture) => {
    const folder = join(prebuilds, `darwin-${architecture}`);
    const problems: string[] = [];
    if (!existsSync(join(folder, 'pty.node'))) {
      problems.push(`pty.node for ${architecture} is missing.`);
    }
    try {
      accessSync(join(folder, 'spawn-helper'), constants.X_OK);
    } catch {
      problems.push(`spawn-helper for ${architecture} is missing or not executable.`);
    }
    return problems;
  });
}

function skillProblems(resources: string): string[] {
  const shipped = readdirSync(join(import.meta.dirname, '../src/studio/skills/.agents/skills'));
  return ['skills-notices.md', ...shipped.map((name) => join('skills', name, 'SKILL.md'))].flatMap((file) =>
    existsSync(join(resources, file)) ? [] : [`${file} is missing in the resources.`],
  );
}

function terminalProblems(app: string, architecture: string): string[] {
  const start = performance.now();
  const { status, stdout, stderr, error } = spawnSync(
    '/usr/bin/arch',
    [`-${architecture}`, join(app, 'Contents/MacOS/Lorewyrm Studio'), '-e', startTerminal],
    {
      encoding: 'utf8',
      timeout: processTimeoutMs,
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        NODE_PTY_FOLDER: join(app, 'Contents/Resources/app.asar/node_modules/node-pty'),
      },
    },
  );
  console.log(`${architecture}: ${Math.round((performance.now() - start) / 1000)} s`);
  const reason = error?.message ?? `exit code ${status}`;
  return status === 0 && stdout.includes(answer)
    ? []
    : [`The packed node-pty starts no terminal on ${architecture} (${reason}).\n${stdout}${stderr}`];
}

const canRun = (architecture: string) => spawnSync('/usr/bin/arch', [`-${architecture}`, '/usr/bin/true']).status === 0;

const [folder] = process.argv.slice(2);
if (!folder) {
  console.error('Usage: node tooling/check-packed-studio.ts <path to Lorewyrm Studio.app>');
  process.exit(1);
}

const app = resolve(folder);
const problems = [
  ...fileProblems(join(app, 'Contents/Resources/app.asar.unpacked/node_modules/node-pty/prebuilds')),
  ...skillProblems(join(app, 'Contents/Resources')),
];
const runnable = ['arm64', 'x86_64'].filter(canRun);
if (problems.length === 0) {
  problems.push(...runnable.flatMap((architecture) => terminalProblems(app, architecture)));
}
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`packed studio ok, terminal started on ${runnable.join(' and ')}`);
