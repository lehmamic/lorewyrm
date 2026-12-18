import type { TerminalOutput } from '../../../preload/agent-api';

export function createOutputWriter(write: (data: string) => void) {
  let position: number | null = null;
  let early: TerminalOutput[] = [];
  const add = ({ data, end }: TerminalOutput) => {
    if (position === null) {
      early.push({ data, end });
      return;
    }
    if (end > position) {
      write(data.slice(-Math.min(data.length, end - position)));
      position = end;
    }
  };
  return {
    add,
    restore: ({ data, end }: TerminalOutput) => {
      write(data);
      position = end;
      early.forEach(add);
      early = [];
    },
  };
}
