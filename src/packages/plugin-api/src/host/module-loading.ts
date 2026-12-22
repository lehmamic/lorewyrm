const lineEnd = String.raw`[\n\r\u2028\u2029]`;
const lineComment = String.raw`(?:\/\/|<!--|-->)[^\n\r\u2028\u2029]*${lineEnd}`;
const blockComment = String.raw`\/\*(?:(?!\*\/)[\s\S])*\*\/`;
const gap = `(?:\\s|${blockComment}|${lineComment})*`;

const dynamicImport = new RegExp(String.raw`(?<![\w$])import${gap}(?:\.${gap}[A-Za-z]+${gap})?\(`);

// Why: a loaded plugin can replace RegExp.prototype.exec, and test() would call the replacement.
const findDynamicImport = RegExp.prototype.exec.bind(dynamicImport);

export function hasDynamicImport(script: string): boolean {
  return findDynamicImport(script) !== null;
}
