export function strictFailure(warnings: number): string {
  return `${warnings === 1 ? '1 warning is an error' : `${warnings} warnings are errors`} because of --strict.`;
}
