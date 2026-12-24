export type StepResult = {
  step: string;
  ok: boolean;
  text?: string;
  data?: unknown;
  url?: string;
  error?: string;
  next?: string;
};
export type DriveReport = {
  ok: boolean;
  person: string;
  surface: string | null;
  feature: string;
  evidence: string;
  url: string | null;
  steps: StepResult[];
  pageErrors: string[];
};

export function renderReport({ person, surface, steps, pageErrors }: DriveReport): string {
  const lines = steps.flatMap(({ step, ok, text, error, next, url }) =>
    ok
      ? [...(text ? [text] : []), `ok   ${step}`]
      : [`FAIL ${step}\n${error}${url ? `\n     at ${url}` : ''}\n→ ${next}`],
  );
  return [
    `--- as ${person}${surface === 'studio' ? ' in the Studio' : ''}`,
    ...lines,
    ...pageErrors.map((error) => `PAGE ERROR ${error}`),
  ].join('\n');
}
