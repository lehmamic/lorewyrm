// Checks the TLA+ model of the "Played" mark. Usage: node .claude/skills/played-encounters/scripts/check.ts [--broken-variants]
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const skill = resolve(import.meta.dirname, '..');
const repository = resolve(skill, '../../..');
const cache = join(homedir(), '.cache', 'lorewyrm-tlc');
const module = 'PlayedEncounters.tla';

const tlc = {
  url: 'https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar',
  sha256: '936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88',
  jar: join(cache, 'tla2tools-1.7.4.jar'),
};
const javaImage = 'eclipse-temurin@sha256:5d7689f47d670aca766b9503a70bccc2d73b4eb9221ae8f714ae958313c4ce70';
const secondsPerRun = 120;
const parallelRuns = 3;

type Outcome = 'holds' | 'NoMarkOfAReopenedFight' | 'EndedFightIsMarked';
type Run = { name: string; config: string; expected: Outcome; note: string; edits?: [string, string][] };

const runs: Run[] = [
  { name: 'one-at-a-time', config: 'one-at-a-time', expected: 'holds', note: 'up to 5 commands, one after the other' },
  { name: 'ends-overlap', config: 'ends-overlap', expected: 'holds', note: '3 overlapping commands, nobody reopens a fight' },
  { name: 'overlap-reopened', config: 'overlap-reopened', expected: 'NoMarkOfAReopenedFight', note: 'known finding 1' },
  { name: 'overlap-ended', config: 'overlap-ended', expected: 'EndedFightIsMarked', note: 'known finding 2' },
  { name: 'second-write-fails', config: 'second-write-fails', expected: 'EndedFightIsMarked', note: 'accepted limit' },
];

const brokenVariants: Run[] = [
  {
    name: 'reopening never takes the mark back',
    config: 'one-at-a-time',
    expected: 'NoMarkOfAReopenedFight',
    note: 'ReopenSessionFightCommandHandler without TakeBackAsync',
    edits: [[`IF r.kind = "End" \\/ (r.kind = "Reopen" /\\ wasEnded)`, `IF r.kind = "End"`]],
  },
  {
    name: 'reopening ignores the other sessions',
    config: 'one-at-a-time',
    expected: 'EndedFightIsMarked',
    note: 'TakeBackPlayed(endedAt, null, now)',
    edits: [['![c].newMark = Latest({session[s].endedAt : s \\in Sessions})', '![c].newMark = Never']],
  },
  {
    name: 'a conflict on the encounter is not retried',
    config: 'ends-overlap',
    expected: 'EndedFightIsMarked',
    note: 'PlayedEncounters.ChangeAsync without its retry',
    edits: [
      [
        `THEN [r EXCEPT !.at = "loadEncounter", !.attempt = r.attempt + 1,`,
        `THEN [r EXCEPT !.at = "failed", !.attempt = r.attempt + 1,`,
      ],
    ],
  },
];

async function installTlc() {
  if (!existsSync(tlc.jar)) {
    const response = await fetch(tlc.url);
    if (!response.ok) throw new Error(`${tlc.url}: ${response.status}`);
    mkdirSync(cache, { recursive: true });
    writeFileSync(tlc.jar, Buffer.from(await response.arrayBuffer()));
  }
  const found = createHash('sha256').update(readFileSync(tlc.jar)).digest('hex');
  if (found !== tlc.sha256) {
    rmSync(tlc.jar);
    throw new Error(`tla2tools.jar has the checksum ${found}, expected ${tlc.sha256}. It was removed, run again.`);
  }
}

function hasJava() {
  try {
    execFileSync('java', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function modelFor({ edits = [] }: Run) {
  const folder = mkdtempSync(join(cache, 'run-'));
  cpSync(join(skill, 'model'), folder, { recursive: true });
  let text = readFileSync(join(folder, module), 'utf8');
  for (const [from, to] of edits) {
    if (text.split(from).length !== 2) throw new Error(`A broken variant no longer fits the model, update it: ${from}`);
    text = text.replace(from, () => to);
  }
  writeFileSync(join(folder, module), text);
  return folder;
}

function tlcOutput(folder: string, config: string, java: boolean): Promise<string> {
  const options = (jar: string, states: string) => [
    '-XX:+UseParallelGC', '-cp', jar, 'tlc2.TLC', '-workers', '2', '-metadir', states, '-config', `${config}.cfg`, module,
  ];
  const [command, args] = java
    ? ['java', options(tlc.jar, join(folder, 'states'))]
    : [
        'docker',
        [
          'run', '--rm', '--network', 'none', '--cpus', '2', '-v', `${tlc.jar}:/tlc.jar:ro`, '-v', `${folder}:/model:ro`,
          '-w', '/model', javaImage, 'timeout', String(secondsPerRun), 'java', ...options('/tlc.jar', '/tmp/states'),
        ],
      ];

  return new Promise((done) => {
    execFile(
      command as string,
      args as string[],
      { cwd: folder, maxBuffer: 1 << 28, timeout: (secondsPerRun + 30) * 1000 },
      (_, stdout, stderr) => done(stdout + stderr),
    );
  });
}

function outcomeOf(output: string): Outcome | undefined {
  if (output.includes('Model checking completed. No error has been found.')) return 'holds';
  return /Invariant (\w+) is violated/.exec(output)?.[1] as Outcome | undefined;
}

function field(text: string, name: string) {
  return new RegExp(`\\b${name} \\|-> "?(\\w+)"?`).exec(text)?.[1] ?? '';
}

function variable(state: string, name: string) {
  return state.split(/^\/\\ /m).find((part) => part.startsWith(`${name} =`)) ?? '';
}

function requestsOf(state: string) {
  return new Map([...variable(state, 'request').matchAll(/(c\d) :>\s*\[([^\]]*)\]/g)].map((match) => [match[1], match[2]]));
}

function storyOf(output: string) {
  const states = output.split(/^State \d+: /m).slice(1);
  return states.slice(1).map((state, index) => {
    const action = /^<(\w+)/.exec(state)?.[1] ?? '?';
    const before = requestsOf(states[index]);
    const [id, now] = [...requestsOf(state)].find(([key, value]) => before.get(key) !== value) ?? [];
    const was = id ? (before.get(id) ?? '') : '';
    const kind = field(now ?? '', 'kind') === 'none' ? field(was, 'kind') : field(now ?? '', 'kind');
    const who = id ? `${id} (${kind}, ${field(now ?? '', 'session') === 'none' ? field(was, 'session') : field(now ?? '', 'session')})` : 'another command';
    const sessions = [...variable(state, 'session').matchAll(/(s\d) :>\s*\[([^\]]*)\]/g)]
      .map((match) => `${match[1]} ${field(match[2], 'endedAt') === '0' ? 'running' : `ended at ${field(match[2], 'endedAt')}`}`)
      .join(', ');
    const mark = field(variable(state, 'encounter'), 'playedAt');
    return `    ${index + 1}. ${who}: ${action}. Fights: ${sessions}. Mark: ${mark === '0' ? 'none' : mark}.`;
  });
}

function requirePromises({ config }: Run) {
  const promises = readFileSync(join(skill, 'model', `${config}.cfg`), 'utf8').split('INVARIANTS')[1]?.trim();
  if (!promises) throw new Error(`${config}.cfg names no promise after INVARIANTS, so it would check nothing.`);
}

async function check(run: Run, java: boolean) {
  requirePromises(run);
  const folder = modelFor(run);
  try {
    const output = await tlcOutput(folder, run.config, java);
    const outcome = outcomeOf(output);
    const isExpected = outcome === run.expected;
    const states = /(\d+) distinct states found, \d+ states left on queue\.\n/.exec(output)?.[1] ?? '?';
    const result = outcome === undefined ? 'DID NOT FINISH' : outcome === 'holds' ? 'holds' : `breaks ${outcome}`;
    const lines = [`${isExpected ? 'as expected' : 'UNEXPECTED '} | ${run.name}: ${result} (${run.note}; ${states} states)`];
    if (outcome === undefined) lines.push(output.split('\n').slice(-25).join('\n'));
    else if (outcome !== 'holds' && !run.edits) lines.push(...storyOf(output));
    console.log(lines.join('\n'));
    return isExpected;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function git(...args: string[]) {
  return execFileSync('git', args, { cwd: repository, encoding: 'utf8' }).split('\n').filter(Boolean);
}

function drift() {
  const text = readFileSync(join(skill, 'SKILL.md'), 'utf8');
  const commit = /^Sync commit: `([0-9a-f]{40})`$/m.exec(text)?.[1];
  const covered = [...new Set([...text.matchAll(/`(src\/[\w./]+\.cs)`/g)].map((match) => match[1]))];
  if (!commit || covered.length === 0) throw new Error('SKILL.md names no sync commit or no covered files.');

  const missing = covered.filter((file) => !existsSync(join(repository, file))).map((file) => `${file} is gone`);
  const changed = git('diff', '--name-only', commit, '--', ...covered).map((file) => `${file} changed since the sync commit`);
  const callers = git(
    'grep', '-lE', '--untracked', String.raw`\.(MarkPlayed|MarkUnplayed|TakeBackPlayed|StartFight|EndFight|ReopenFight)\(`,
    '--', 'src/DmTool.Application', 'src/DmTool.Infrastructure', 'src/DmTool.Server',
  )
    .filter((file) => !covered.includes(file) && !file.endsWith('/MarkSessionPlayedCommandHandler.cs'))
    .map((file) => `${file} changes a fight or the mark and is not covered`);

  return [...new Set([...missing, ...changed, ...callers])];
}

await installTlc();
const java = hasJava();
const selected = process.argv.includes('--broken-variants') ? brokenVariants : runs;
const queue = [...selected];
const results: boolean[] = [];
await Promise.all(
  Array.from({ length: parallelRuns }, async () => {
    for (let run = queue.shift(); run; run = queue.shift()) results.push(await check(run, java));
  }),
);

const drifted = drift();
if (drifted.length > 0) {
  console.log(`\nThe code moved. Compare the model with it before you trust the result:\n${drifted.map((line) => `  - ${line}`).join('\n')}`);
}
process.exitCode = results.includes(false) ? 1 : drifted.length > 0 ? 2 : 0;
console.log(`\n${['OK', 'FAILED: a result is not the expected one', 'STALE: the model needs another look'][process.exitCode]}`);
