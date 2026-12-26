import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

import { parse } from 'yaml';

import { parsePins } from './fetch-plugins.ts';

export type Repository = {
  files: string[];
  read: (file: string) => string;
  exists: (path: string) => boolean;
};

const repositoryRoot = join(import.meta.dirname, '..');
const decisionLog = 'docs/14-decision-log/';
const adrSections = ['Status', 'Context', 'Decision', 'Consequences'];
const maxAdrLines = 40;
const maxDecisionSentences = 3;

// Why: the prototype is throwaway, the other folders hold texts of others or generated ones.
const foreignDocs = /^(prototype|seed|src\/studio\/skills)\/|\/fixtures\//;

function git(...parameters: string[]): string[] {
  const { stdout, status, stderr } = spawnSync('git', parameters, {
    cwd: repositoryRoot,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (status !== 0) {
    throw new Error(`git ${parameters.join(' ')} failed. ${stderr}`);
  }
  return stdout.split('\n').filter((line) => line !== '');
}

function localRepository(): Repository {
  const exists = (path: string) => existsSync(join(repositoryRoot, path));
  return {
    files: git('ls-files', '--cached', '--others', '--exclude-standard').filter(exists),
    read: (file) => readFileSync(join(repositoryRoot, file), 'utf8'),
    exists,
  };
}

function fileNameProblems({ files }: Repository): string[] {
  return files
    .filter((file) => /^(src|tooling|smoke)\/.*\.(ts|tsx)$/.test(file) && !foreignDocs.test(file))
    .filter((file) => !/^[a-z0-9]+([-.][a-z0-9]+)*$/.test(file.split('/').at(-1)!))
    .map((file) => `${file}: file names are kebab-case.`);
}

function agentInstructionProblems({ read }: Repository): string[] {
  return read('CLAUDE.md').trim() === '@AGENTS.md'
    ? []
    : ['CLAUDE.md: contains nothing but @AGENTS.md. Instructions go into AGENTS.md.'];
}

const withoutCode = (markdown: string) => markdown.replace(/^```[^]*?^```/gm, '').replace(/`[^`\n]*`/g, '');

function anchorsOf(markdown: string): Set<string> {
  const headings = markdown.replace(/^```[^]*?^```/gm, '').matchAll(/^#+ (.+)$/gm);
  return new Set(
    [...headings].map(([, heading]) =>
      heading!
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .trim()
        .replaceAll(' ', '-'),
    ),
  );
}

function linkProblems({ files, read, exists }: Repository): string[] {
  const docs = files.filter((file) => file.endsWith('.md') && !foreignDocs.test(file));
  return docs.flatMap((file) =>
    [...withoutCode(read(file)).matchAll(/\]\(([^)\s]+)\)/g)]
      .map(([, link]) => link!)
      .filter((link) => !/^[a-z]+:/i.test(link))
      .flatMap((link) => {
        const [path, anchor] = link.split('#');
        const target = path ? normalize(join(dirname(file), path)) : file;
        if (!exists(target)) {
          return [`${file}: the link ${link} leads nowhere.`];
        }
        return anchor && target.endsWith('.md') && !anchorsOf(read(target)).has(anchor)
          ? [`${file}: the link ${link} names a heading that does not exist.`]
          : [];
      }),
  );
}

const repositoryPath = /^(?:src|docs|tooling|smoke|seed|infrastructure|\.github)\/[\w./-]+$/;
const buildOutput = /\/(?:dist|out|release|build)(?:\/|$)/;

function referenceProblems({ files, read, exists }: Repository): string[] {
  const scripts = new Set(
    files
      .filter((file) => /(^|\/)package\.json$/.test(file) && !foreignDocs.test(file))
      .flatMap((file) => Object.keys((JSON.parse(read(file)) as { scripts?: object }).scripts ?? {})),
  );
  return files
    .filter((file) => file === 'AGENTS.md' || /^docs\/[^/]+\.md$/.test(file))
    .flatMap((file) => {
      const text = read(file);
      const paths = [...text.matchAll(/`([^`\n]+)`/g)]
        .map(([, span]) => span!)
        .filter((span) => repositoryPath.test(span) && !buildOutput.test(span) && !exists(span))
        .map((span) => `${file}: ${span} does not exist.`);
      const commands = [...text.matchAll(/npm run ([\w:-]+)/g)]
        .map(([, script]) => script!)
        .filter((script) => !scripts.has(script))
        .map((script) => `${file}: there is no script "${script}".`);
      return [...paths, ...commands];
    });
}

function decisionProblems({ files, read }: Repository): string[] {
  const index = read(`${decisionLog}index.md`);
  return files
    .filter((file) => file.startsWith(`${decisionLog}adr-`))
    .flatMap((file) => {
      const name = file.slice(decisionLog.length);
      const text = read(file);
      const problems: string[] = [];
      const sections = [...text.matchAll(/^## (.+)$/gm)].map(([, title]) => title!);
      const sectionText = (title: string) => text.split(`\n## ${title}\n`)[1]?.split('\n## ')[0]?.trim() ?? '';
      const status = sectionText('Status');
      const decision = sectionText('Decision');

      if (sections.join() !== adrSections.join()) {
        problems.push(`has exactly the sections ${adrSections.join(', ')}.`);
      }
      if (!/^(Proposed|Accepted|Deprecated|Superseded by \[?ADR-\d{3}\b.*)$/.test(status)) {
        problems.push('has the status Proposed, Accepted, Deprecated or Superseded by ADR-NNN.');
      }
      if (!decision.startsWith('We will ')) {
        problems.push('starts its decision with "We will".');
      }
      if (decision.split(/[.!?](?:\s|$)/).filter(Boolean).length > maxDecisionSentences) {
        problems.push(`states the decision in at most ${maxDecisionSentences} sentences.`);
      }
      if (text.trimEnd().split('\n').length > maxAdrLines) {
        problems.push(`fits on one screen, at most ${maxAdrLines} lines.`);
      }
      const row = index.split('\n').find((line) => line.includes(`](${name})`));
      if (!row?.trimEnd().endsWith(`| ${status} |`)) {
        problems.push('is in index.md with the same status.');
      }
      return problems.map((problem) => `${file}: an ADR ${problem}`);
    });
}

const shippingFiles = ['src/DmTool.Server/DmTool.Server.csproj', '.github/workflows/deploy.yml', 'src/web/Dockerfile'];

function shippedPluginProblems({ read }: Repository): string[] {
  const forbidden = [
    'src/systems',
    '..\\systems',
    '../systems',
    ...parsePins(read('rule-plugins.json')).map(({ id }) => id),
  ];
  return shippingFiles.flatMap((file) => {
    const text = read(file);
    return forbidden
      .filter((name) => text.includes(name))
      .map((name) => `${file}: names ${name}. Plugins are uploaded to a running server, not shipped with the app.`);
  });
}

const buildWorkflow = '.github/workflows/build.yml';

type Workflow = { jobs?: Record<string, { steps?: { run?: string }[] } | undefined> } | null;

function fetchesPinnedPlugins(command: string): boolean {
  if (/plugins:fetch|fetch-plugins\.ts/.test(command)) {
    return !/plugins:fetch\s.*--\s.*--production\b|fetch-plugins\.ts\s.*--production\b/.test(command);
  }
  const [npmCommand] = command.split(' -- ');
  return /\bnpm\s(.*\s)?(test(:\S+)?|smoke)(\s|$)/.test(npmCommand!);
}

function commandsOf(steps: { run?: string }[]): string[] {
  return steps.flatMap(({ run = '' }) => run.replace(/\\\n/g, ' ').split(/[\n;&|]+/)).map((command) => command.trim());
}

const workspaceManifest = /^src\/(packages\/[^/]+|web|studio)\/package\.json$/;

function untestedWorkspaceProblems({ files, read }: Repository): string[] {
  const jobs = Object.values((parse(read(buildWorkflow)) as Workflow)?.jobs ?? {});
  const tests = jobs
    .flatMap((job) => commandsOf(job?.steps ?? []))
    .filter((command) => /^npm (run )?test(\s|$)/.test(command))
    .map((command) => command.split(/\s+/));
  return files
    .filter((file) => workspaceManifest.test(file))
    .map((file) => JSON.parse(read(file)) as { name: string; scripts?: { test?: string } })
    .filter(({ scripts }) => scripts?.test)
    .filter(
      ({ name }) =>
        !tests.some(
          (words) => words.includes(`--workspace=${name}`) || !words.some((word) => word.startsWith('--workspace')),
        ),
    )
    .map(
      ({ name }) =>
        `${buildWorkflow}: no job runs the tests of ${name}. Add --workspace=${name} to the job "test-packages".`,
    );
}

function compatibilityJobProblems({ read }: Repository): string[] {
  const steps = (parse(read(buildWorkflow)) as Workflow)?.jobs?.['compatibility']?.steps;
  if (!steps) {
    return [
      `${buildWorkflow}: has no job "compatibility" with steps. After a rename, change the name in this check too.`,
    ];
  }
  return commandsOf(steps)
    .filter(fetchesPinnedPlugins)
    .map(
      (command) =>
        `${buildWorkflow}: "${command}" in the job "compatibility" puts the pinned plugins in place of those of production. ` +
        'Call the test runner directly, and fetch only with "npm run plugins:fetch -- --production".',
    );
}

export function repositoryProblems(repository: Repository = localRepository()): string[] {
  return [
    fileNameProblems,
    agentInstructionProblems,
    linkProblems,
    referenceProblems,
    decisionProblems,
    shippedPluginProblems,
    untestedWorkspaceProblems,
    compatibilityJobProblems,
  ].flatMap((check) => check(repository));
}

if (process.argv[1] === import.meta.filename) {
  const problems = repositoryProblems();
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('file names, links, decision log, shipped files, tested workspaces and compatibility job ok');
}
