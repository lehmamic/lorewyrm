import type { TerminalOutput, TerminalSize } from '../../preload/agent-api';
import type { AgentLaunch } from './agent-adapter';
import { toPlatformCommand } from './platform-command';

export type Pty = {
  pid: number;
  write: (data: string) => void;
  resize: (columns: number, rows: number) => void;
  kill: () => void;
  forceKill: () => void;
  onData: (listener: (data: string) => void) => void;
  onExit: (listener: () => void) => void;
};

export type SpawnPty = (launch: AgentLaunch, size: TerminalSize) => Promise<Pty>;

export type TerminalListener = {
  onOutput: (id: string, output: TerminalOutput) => void;
  onExit: (id: string) => void;
};

const batchMs = 16;
const keptOutputLength = 400_000;
const forceAfterMs = 2_000;

type Terminal = {
  pty: Pty;
  data: string;
  pending: string;
  end: number;
  isRunning: boolean;
  timer: NodeJS.Timeout | undefined;
  exited: Promise<void>;
};

export class TerminalHost {
  private readonly terminals = new Map<string, Terminal>();

  constructor(
    private readonly spawn: SpawnPty,
    private readonly listener: TerminalListener,
  ) {}

  isRunning(id: string): boolean {
    return this.terminals.get(id)?.isRunning ?? false;
  }

  get hasRunning(): boolean {
    return [...this.terminals.values()].some(({ isRunning }) => isRunning);
  }

  async open(id: string, launch: AgentLaunch, size: TerminalSize): Promise<void> {
    const pty = await this.spawn(launch, size);
    let markExited = () => undefined as void;
    const exited = new Promise<void>((resolve) => {
      markExited = resolve;
    });
    const terminal: Terminal = { pty, data: '', pending: '', end: 0, isRunning: true, timer: undefined, exited };
    this.terminals.set(id, terminal);
    pty.onData((data) => {
      terminal.pending += data;
      terminal.timer ??= setTimeout(() => this.flush(id, terminal), batchMs);
    });
    pty.onExit(() => {
      this.flush(id, terminal);
      terminal.isRunning = false;
      markExited();
      this.listener.onExit(id);
    });
  }

  write(id: string, data: string): void {
    if (this.isRunning(id)) {
      this.terminals.get(id)?.pty.write(data);
    }
  }

  resize(id: string, { columns, rows }: TerminalSize): void {
    if (this.isRunning(id)) {
      this.terminals.get(id)?.pty.resize(columns, rows);
    }
  }

  output(id: string): TerminalOutput {
    const terminal = this.terminals.get(id);
    return { data: terminal?.data ?? '', end: terminal?.end ?? 0 };
  }

  async close(id: string): Promise<void> {
    const terminal = this.terminals.get(id);
    if (!terminal?.isRunning) {
      return;
    }
    terminal.pty.kill();
    const force = setTimeout(() => terminal.pty.forceKill(), forceAfterMs);
    await terminal.exited;
    clearTimeout(force);
  }

  async closeAll(): Promise<void> {
    await Promise.all([...this.terminals.keys()].map((id) => this.close(id)));
  }

  forget(id: string): void {
    this.terminals.delete(id);
  }

  private flush(id: string, terminal: Terminal): void {
    clearTimeout(terminal.timer);
    terminal.timer = undefined;
    if (!terminal.pending) {
      return;
    }
    const data = terminal.pending;
    terminal.pending = '';
    terminal.data = (terminal.data + data).slice(-keptOutputLength);
    terminal.end += data.length;
    if (this.terminals.get(id) === terminal) {
      this.listener.onOutput(id, { data, end: terminal.end });
    }
  }
}

export function createSpawnPty(platform: NodeJS.Platform): SpawnPty {
  return async (launch, { columns, rows }) => {
    const { spawn } = await import('node-pty');
    const { file, args, isVerbatim } = toPlatformCommand(platform, launch);
    const pty = spawn(file, isVerbatim ? args.join(' ') : args, {
      name: 'xterm-256color',
      cols: columns,
      rows,
      cwd: launch.cwd,
      env: { ...launch.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' },
    });
    return {
      pid: pty.pid,
      write: (data) => pty.write(data),
      resize: (width, height) => pty.resize(width, height),
      kill: () => pty.kill(),
      forceKill: () => (platform === 'win32' ? pty.kill() : pty.kill('SIGKILL')),
      onData: (listener) => void pty.onData(listener),
      onExit: (listener) => void pty.onExit(() => listener()),
    };
  };
}
