import type { TerminalOutput } from '../../../preload/agent-api';

export type OutputPart = TerminalOutput & { isRepeated: boolean };

export function createOutputWriter(shownEnd: number, write: (part: OutputPart) => void) {
  let position: number | null = null;
  let early: TerminalOutput[] = [];
  const add = ({ data, end }: TerminalOutput) => {
    if (position === null) {
      early.push({ data, end });
      return;
    }
    if (end > position) {
      write({ data: data.slice(-Math.min(data.length, end - position)), end, isRepeated: false });
      position = end;
    }
  };
  return {
    add,
    restore: ({ data, end }: TerminalOutput) => {
      const newLength = Math.min(data.length, Math.max(0, end - shownEnd));
      const repeated = data.slice(0, data.length - newLength);
      if (repeated) {
        write({ data: repeated, end: end - newLength, isRepeated: true });
      }
      position = end - newLength;
      add({ data, end });
      early.forEach(add);
      early = [];
    },
  };
}
