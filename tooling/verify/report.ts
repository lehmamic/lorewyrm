export type StepResult = {
  step: string;
  ok: boolean;
  text?: string;
  data?: unknown;
  error?: string;
  next?: string;
};
export type DriveReport = {
  ok: boolean;
  person: string;
  feature: string;
  evidence: string;
  url: string;
  steps: StepResult[];
  pageErrors: string[];
};

export function renderReport({ person, steps, pageErrors, url }: DriveReport): string {
  const lines = steps.flatMap(({ step, ok, text, error, next }) =>
    ok ? [...(text ? [text] : []), `ok   ${step}`] : [`FAIL ${step}\n${error}\n     at ${url}\n→ ${next}`],
  );
  return [`--- as ${person}`, ...lines, ...pageErrors.map((error) => `PAGE ERROR ${error}`)].join('\n');
}
