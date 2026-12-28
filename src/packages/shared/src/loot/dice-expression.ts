import { Locale } from '../i18n/locale';
import { rollDice, type RollDie, rollDie } from '../workflows/roll-dice';

export type DiceExpression = {
  count: number;
  sides: number;
  factor: number;
  bonus: number;
};

const amount = String.raw`\d{1,3}(?:[.,'’]\d{3})+|\d{1,5}`;
const end = String.raw`(?![\p{L}\p{N}]|[.,'’]\d)`;
const expressionPattern = new RegExp(
  String.raw`(?<![\p{L}\p{N}]|\d[.,])(?<count>\d+)?\s?[wd](?<sides>\d+)(?:(?=x\d)|(?![\p{L}\p{N}]))` +
    String.raw`(?:\s*[×x*]\s*(?<factor>${amount})${end})?` +
    String.raw`(?:\s*(?<sign>[+\-−–])\s*(?<bonus>${amount})${end})?` +
    String.raw`(?:\s*\)\s*[×x*]\s*(?<outerFactor>${amount})${end}` +
    String.raw`(?:\s*(?<outerSign>[+\-−–])\s*(?<outerBonus>${amount})${end})?)?`,
  'giu',
);

const maxCount = 100;
const maxSides = 1000;
// The API keeps no more of a loot item
const maxResult = 1_000_000_000;
const maxExpressions = 10;

export type FoundDice = { dice: DiceExpression; start: number; end: number };

function toNumber(value: string): number {
  return Number(value.replaceAll(/\D/g, ''));
}

function toBonus(sign: string | undefined, value: string | undefined): number {
  return value ? toNumber(value) * (sign === '+' ? 1 : -1) : 0;
}

function isRollable({ count, sides, factor, bonus }: DiceExpression): boolean {
  return (
    count >= 1 &&
    count <= maxCount &&
    sides >= 2 &&
    sides <= maxSides &&
    factor >= 1 &&
    count * sides * factor + bonus <= maxResult &&
    count * factor + bonus >= -maxResult
  );
}

// The match starts behind the bracket that an outer factor closes.
function startOf(text: string, index: number, isBracketed: boolean): number {
  const opening = isBracketed ? /\(\s*$/.exec(text.slice(0, index)) : null;
  return opening ? opening.index : index;
}

export function findAllDice(text: string): FoundDice[] {
  const found = [...text.matchAll(expressionPattern)].map(({ 0: match, index, groups }) => {
    const { count, sides, factor, sign, bonus, outerFactor, outerSign, outerBonus } = groups!;
    const times = outerFactor ? toNumber(outerFactor) : 1;
    const dice = {
      count: Number(count ?? 1),
      sides: Number(sides),
      factor: (factor ? toNumber(factor) : 1) * times,
      bonus: toBonus(sign, bonus) * times + toBonus(outerSign, outerBonus),
    };
    const first = index + match.length - match.trimStart().length;
    return { dice, start: startOf(text, first, outerFactor !== undefined), end: index + match.length };
  });
  return found.filter(({ dice }) => isRollable(dice)).slice(0, maxExpressions);
}

export function findDice(text: string): DiceExpression | null {
  return findAllDice(text)[0]?.dice ?? null;
}

export function withRolls(text: string, totals: readonly number[], locale: Locale): string {
  const numbers = new Intl.NumberFormat(locale);
  return findAllDice(text).reduceRight(
    (current, { start, end }, index) =>
      index < totals.length ? current.slice(0, start) + numbers.format(totals[index]!) + current.slice(end) : current,
    text,
  );
}

export function averageOf({ count, sides, factor, bonus }: DiceExpression): number {
  return ((count * (sides + 1)) / 2) * factor + bonus;
}

export function rollExpression({ count, sides, factor, bonus }: DiceExpression, roll: RollDie = rollDie): number {
  return rollDice(`${count}d${sides}`, roll) * factor + bonus;
}

export function localizeDice(expression: string, locale: Locale): string {
  return locale === Locale.German ? expression.replace(/(?<=\d)d(?=\d)/g, 'W') : expression;
}

export function formatDice({ count, sides, factor, bonus }: DiceExpression, locale: Locale): string {
  const numbers = new Intl.NumberFormat(locale);
  const dice = localizeDice(`${count}d${sides}`, locale);
  const times = factor === 1 ? '' : ` × ${numbers.format(factor)}`;
  const plus = bonus === 0 ? '' : ` ${bonus > 0 ? '+' : '−'} ${numbers.format(Math.abs(bonus))}`;

  return `${dice}${times}${plus}`;
}

export function formatAverage(dice: DiceExpression, locale: Locale): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(averageOf(dice));
}
