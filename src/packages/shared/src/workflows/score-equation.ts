export type ScoreGain = { key: string; origin: string; amount: number };

export type ScoreEquation = {
  total: number | undefined;
  base: number | undefined;
  gains: ScoreGain[];
  // False when the plugin counts something else into the total, then the parts are shown without a sum.
  addsUp: boolean;
};

export function scoreEquation(base: number | undefined, gains: ScoreGain[], total: number | undefined): ScoreEquation {
  const sum = gains.reduce((found, { amount }) => found + amount, base ?? 0);
  return { total, base, gains, addsUp: base !== undefined && total === sum };
}
