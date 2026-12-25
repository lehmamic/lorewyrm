const argumentCounts: Partial<Record<string, number>> = {
  m: 2,
  l: 2,
  h: 1,
  v: 1,
  c: 6,
  s: 4,
  q: 4,
  t: 2,
  a: 7,
  z: 0,
};

const space = /[\t\n\r ]*/y;
const separator = /[\t\n\r ]*,?[\t\n\r ]*/y;
const number = /[+-]?(?:\d*\.\d+|\d+)(?:[eE][+-]?\d+)?/y;
const flag = /[01]/y;

function endOf(token: RegExp, text: string, start: number): number | null {
  token.lastIndex = start;
  return token.test(text) ? token.lastIndex : null;
}

export function isIconPath(path: string): boolean {
  let position = endOf(space, path, 0) ?? 0;
  if (path[position]?.toLowerCase() !== 'm') {
    return false;
  }
  while (position < path.length) {
    const command = path[position]!.toLowerCase();
    const count = argumentCounts[command];
    if (count === undefined) {
      return false;
    }
    position = endOf(space, path, position + 1) ?? path.length;
    if (count === 0) {
      continue;
    }
    let read = 0;
    for (;;) {
      const isFlag = command === 'a' && (read % count === 3 || read % count === 4);
      const start = read === 0 ? position : (endOf(separator, path, position) ?? position);
      const end = endOf(isFlag ? flag : number, path, start);
      if (end === null) {
        break;
      }
      position = end;
      read += 1;
    }
    if (read === 0 || read % count !== 0) {
      return false;
    }
    position = endOf(space, path, position) ?? path.length;
  }
  return true;
}
