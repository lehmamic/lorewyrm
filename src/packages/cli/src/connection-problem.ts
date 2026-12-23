export function connectionProblem(error: unknown): string {
  const { cause, message } = error as Error;
  if (!(cause instanceof Error)) {
    return message;
  }
  return cause.message || (cause as NodeJS.ErrnoException).code || message;
}
