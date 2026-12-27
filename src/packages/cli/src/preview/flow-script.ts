export type Named = { choice: string; from?: string };

export type FlowCommand =
  | { op: 'create' | 'level-up' | 'next' | 'back' | 'finish' }
  | { op: 'start'; workflow: string }
  | { op: 'goto'; step: string }
  | { op: 'select'; entry: string }
  | ({ op: 'choose'; options: string[] } & Named)
  | ({ op: 'confirm'; option: string } & Named)
  | ({ op: 'assign'; values: [string, number][] } & Named)
  | ({ op: 'dice'; totals: number[] } & Named)
  | ({ op: 'locked'; option: string; why?: string } & Named)
  | { op: 'type'; field: string; text: string }
  | { op: 'click'; name: string }
  | { op: 'see' | 'gone'; texts: string[] }
  | { op: 'shot'; name: string }
  | { op: 'locale'; locale: 'en' | 'de' };

export type FlowLine = { line: number; text: string; command: FlowCommand };

type Token = { value: string; isQuoted: boolean };

const fileName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function tokensOf(text: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < text.length) {
    if (/\s/.test(text[index]!)) {
      index += 1;
      continue;
    }
    if (text[index] === '#') {
      break;
    }
    let value = '';
    const isQuoted = text[index] === '"';
    while (index < text.length && !/\s/.test(text[index]!)) {
      if (text[index] !== '"') {
        value += text[index];
        index += 1;
        continue;
      }
      const end = text.indexOf('"', index + 1);
      if (end < 0) {
        throw new Error('a quote is not closed');
      }
      value += text.slice(index + 1, end);
      index = end + 1;
    }
    tokens.push({ value, isQuoted });
  }
  return tokens;
}

function named(tokens: Token[], usage: string): Named & { rest: Token[] } {
  const [choice, ...after] = tokens;
  const hasFrom = after[0]?.value === 'from' && !after[0].isQuoted;
  if (!choice || (hasFrom && !after[1])) {
    throw new Error(`write ${usage}`);
  }
  return {
    choice: choice.value,
    ...(hasFrom && { from: after[1]!.value }),
    rest: hasFrom ? after.slice(2) : after,
  };
}

function words(tokens: Token[], min: number, max: number, usage: string): string[] {
  if (tokens.length < min || tokens.length > max) {
    throw new Error(`write ${usage}`);
  }
  return tokens.map(({ value }) => value);
}

function numberOf(text: string): number {
  const number = /^[+-]?\d+$/.test(text) ? Number(text) : Number.NaN;
  if (Number.isNaN(number)) {
    throw new Error(`"${text}" is no number`);
  }
  return number;
}

function assignment({ value }: Token): [string, number] {
  const at = value.lastIndexOf('=');
  if (at < 1) {
    throw new Error(`"${value}" is no "<value>"=<number>`);
  }
  return [value.slice(0, at), numberOf(value.slice(at + 1))];
}

type Parse = (args: Token[]) => FlowCommand;

const plain =
  (op: 'create' | 'level-up' | 'next' | 'back' | 'finish'): Parse =>
  (args) => {
    words(args, 0, 0, `${op} alone`);
    return { op };
  };

const texts =
  (op: 'see' | 'gone'): Parse =>
  (args) => ({ op, texts: words(args, 1, Infinity, `${op} "<text>"…`) });

const parsers: Record<string, Parse> = {
  create: plain('create'),
  'level-up': plain('level-up'),
  next: plain('next'),
  back: plain('back'),
  finish: plain('finish'),
  start: (args) => ({ op: 'start', workflow: words(args, 1, 1, 'start <workflow>')[0]! }),
  goto: (args) => ({ op: 'goto', step: words(args, 1, 1, 'goto <step>')[0]! }),
  select: (args) => ({ op: 'select', entry: words(args, 1, 1, 'select "<entry>"')[0]! }),
  choose: (args) => {
    const { rest, ...name } = named(args, 'choose "<choice>" [from "<entry>"] "<option>"…');
    return { op: 'choose', ...name, options: rest.map(({ value }) => value) };
  },
  confirm: (args) => {
    const usage = 'confirm "<choice>" [from "<entry>"] "<option>"';
    const { rest, ...name } = named(args, usage);
    return { op: 'confirm', ...name, option: words(rest, 1, 1, usage)[0]! };
  },
  assign: (args) => {
    const usage = 'assign "<choice>" [from "<entry>"] "<value>"=<number>…';
    const { rest, ...name } = named(args, usage);
    if (rest.length === 0) {
      throw new Error(`write ${usage}`);
    }
    return { op: 'assign', ...name, values: rest.map(assignment) };
  },
  dice: (args) => {
    const usage = 'dice "<choice>" [from "<entry>"] <number>…';
    const { rest, ...name } = named(args, usage);
    if (rest.length === 0) {
      throw new Error(`write ${usage}`);
    }
    return { op: 'dice', ...name, totals: rest.map(({ value }) => numberOf(value)) };
  },
  locked: (args) => {
    const usage = 'locked "<choice>" [from "<entry>"] "<option>" ["<why>"]';
    const { rest, ...name } = named(args, usage);
    const [option, why] = words(rest, 1, 2, usage);
    return { op: 'locked', ...name, option: option!, ...(why !== undefined && { why }) };
  },
  type: (args) => {
    const [field, text] = words(args, 2, 2, 'type "<field>" "<text>"');
    return { op: 'type', field: field!, text: text! };
  },
  click: (args) => ({ op: 'click', name: words(args, 1, 1, 'click "<name>"')[0]! }),
  see: texts('see'),
  gone: texts('gone'),
  shot: (args) => {
    const [name] = words(args, 1, 1, 'shot <name>');
    if (!fileName.test(name!)) {
      throw new Error('the name of a shot is made of letters, digits, ".", "_" and "-"');
    }
    return { op: 'shot', name: name! };
  },
  locale: (args) => {
    const [locale] = words(args, 1, 1, 'locale en|de');
    if (locale !== 'en' && locale !== 'de') {
      throw new Error('write locale en or locale de');
    }
    return { op: 'locale', locale };
  },
};

export function parseFlow(content: string, file: string): FlowLine[] {
  const lines: FlowLine[] = [];
  const problems: string[] = [];
  content.split(/\r?\n/).forEach((text, index) => {
    try {
      const [name, ...args] = tokensOf(text);
      if (!name) {
        return;
      }
      const parse = Object.hasOwn(parsers, name.value) ? parsers[name.value] : undefined;
      if (!parse) {
        throw new Error(`unknown command "${name.value}", there are ${Object.keys(parsers).join(', ')}`);
      }
      lines.push({ line: index + 1, text: text.trim(), command: parse(args) });
    } catch (error) {
      problems.push(`${file}:${index + 1}: ${(error as Error).message}`);
    }
  });
  if (problems.length === 0 && lines.length === 0) {
    problems.push(`${file} has no command.`);
  }
  if (problems.length > 0) {
    throw new Error(problems.join('\n'));
  }
  return lines;
}
