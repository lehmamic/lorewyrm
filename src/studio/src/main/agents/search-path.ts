import { spawn } from 'node:child_process';
import { posix, win32 } from 'node:path';

import { pathDelimiter } from './find-on-path';

const shellTimeoutMs = 5_000;
const printPath = 'printf "__PATH__%s__PATH__" "$PATH"';
const pathAnswer = /__PATH__(.*)__PATH__/;

export function readLoginShell(shell: string, timeoutMs = shellTimeoutMs): Promise<string> {
  return new Promise((resolve) => {
    const child = spawn(shell, ['-ilc', printPath], { stdio: ['ignore', 'pipe', 'ignore'] });
    let output = '';
    const finish = () => {
      clearTimeout(timer);
      child.stdout.destroy();
      resolve(pathAnswer.exec(output)?.[1] ?? '');
    };
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish();
    }, timeoutMs);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      output += chunk;
      if (pathAnswer.test(output)) {
        finish();
      }
    });
    child.on('error', finish);
    child.on('close', finish);
  });
}

export type SearchPathOptions = {
  platform: NodeJS.Platform;
  environment: NodeJS.ProcessEnv;
  home: string;
  fixed?: string;
  loginShell?: (shell: string) => Promise<string>;
};

export class SearchPath {
  private folders: string[];

  constructor(private readonly options: SearchPathOptions) {
    this.folders = this.split(options.fixed ?? options.environment.PATH ?? options.environment.Path ?? '');
  }

  value(): string {
    return this.folders.join(pathDelimiter(this.options.platform));
  }

  async load(): Promise<void> {
    const { platform, environment, loginShell = readLoginShell, fixed } = this.options;
    if (fixed !== undefined) {
      return;
    }
    const fromShell = platform === 'win32' ? '' : await loginShell(environment.SHELL || '/bin/zsh');
    this.folders = [...new Set([...this.folders, ...this.split(fromShell), ...this.usualFolders()])];
  }

  private split(text: string): string[] {
    return text.split(pathDelimiter(this.options.platform)).filter(Boolean);
  }

  private usualFolders(): string[] {
    const { platform, home, environment } = this.options;
    if (platform === 'win32') {
      const local = environment.LOCALAPPDATA ?? win32.join(home, 'AppData', 'Local');
      return [
        win32.join(home, '.local', 'bin'),
        win32.join(local, 'Programs', 'OpenAI', 'Codex', 'bin'),
        win32.join(local, 'agy', 'bin'),
      ];
    }
    return [posix.join(home, '.local/bin'), posix.join(home, '.claude/local'), '/opt/homebrew/bin', '/usr/local/bin'];
  }
}
