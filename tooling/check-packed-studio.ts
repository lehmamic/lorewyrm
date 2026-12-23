import { spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

type Start = { name: string; command: string; args: string[] };
type PackedStudio = { resources: string; fileProblems: (nodePty: string) => string[]; starts: Start[] };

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

function macFileProblems(nodePty: string): string[] {
  return ['arm64', 'x64'].flatMap((architecture) => {
    const folder = join(nodePty, 'prebuilds', `darwin-${architecture}`);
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

// node-pty has no prebuild for Linux, electron-builder compiles it while packing
function linuxFileProblems(nodePty: string): string[] {
  return existsSync(join(nodePty, 'build/Release/pty.node')) ? [] : ['The compiled pty.node is missing.'];
}

function macStudio(app: string): PackedStudio {
  const program = join(app, 'Contents/MacOS/Lorewyrm Studio');
  return {
    resources: join(app, 'Contents/Resources'),
    fileProblems: macFileProblems,
    starts: ['arm64', 'x86_64']
      .filter((architecture) => spawnSync('/usr/bin/arch', [`-${architecture}`, '/usr/bin/true']).status === 0)
      .map((architecture) => ({ name: architecture, command: '/usr/bin/arch', args: [`-${architecture}`, program] })),
  };
}

function linuxStudio(folder: string): PackedStudio {
  return {
    resources: join(folder, 'resources'),
    fileProblems: linuxFileProblems,
    starts: [{ name: `linux ${process.arch}`, command: join(folder, 'lorewyrm-studio'), args: [] }],
  };
}

function skillProblems(resources: string): string[] {
  const shipped = readdirSync(join(import.meta.dirname, '../src/studio/skills/.agents/skills'));
  return ['skills-notices.md', ...shipped.map((name) => join('skills', name, 'SKILL.md'))].flatMap((file) =>
    existsSync(join(resources, file)) ? [] : [`${file} is missing in the resources.`],
  );
}

function terminalProblems(resources: string, { name, command, args }: Start): string[] {
  const start = performance.now();
  const { status, stdout, stderr, error } = spawnSync(command, [...args, '-e', startTerminal], {
    encoding: 'utf8',
    timeout: processTimeoutMs,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      NODE_PTY_FOLDER: join(resources, 'app.asar/node_modules/node-pty'),
    },
  });
  console.log(`${name}: ${Math.round((performance.now() - start) / 1000)} s`);
  const reason = error?.message ?? `exit code ${status}`;
  return status === 0 && stdout.includes(answer)
    ? []
    : [`The packed node-pty starts no terminal on ${name} (${reason}).\n${stdout}${stderr}`];
}

const [folder] = process.argv.slice(2);
if (!folder) {
  console.error('Usage: node tooling/check-packed-studio.ts <path to Lorewyrm Studio.app or to linux-unpacked>');
  process.exit(1);
}

const packed = resolve(folder);
const { resources, fileProblems, starts } = packed.endsWith('.app') ? macStudio(packed) : linuxStudio(packed);
const problems = [
  ...fileProblems(join(resources, 'app.asar.unpacked/node_modules/node-pty')),
  ...skillProblems(resources),
];
if (problems.length === 0) {
  problems.push(...starts.flatMap((start) => terminalProblems(resources, start)));
}
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`packed studio ok, terminal started on ${starts.map(({ name }) => name).join(' and ')}`);
