import { Locale } from '../i18n/locale';
import { MeasurementSystem } from './measurement-system';
import { digitsPattern, isMixedNumber, readNumber, wordsPattern, writeNumber } from './read-numbers';
import { readUnit, type Unit, UnitId, unitPattern, units, type UnitWord } from './units';

export type ConvertOptions = { system: MeasurementSystem; language: Locale };

type Measure = {
  start: number;
  end: number;
  value: number;
  isWord: boolean;
  suffix: string;
  separator: string;
  unitText: string;
  word: UnitWord | null;
};

const unitEnd = String.raw`(?![\p{L}\p{N}²³^]|/[hs]\b)`;
const measurePattern = new RegExp(
  String.raw`(?:(?<![\p{L}\p{N}_]|\p{N}[.,])(?<digits>${digitsPattern})|(?<![\p{L}\p{N}_]|\p{L}[-‑])(?<words>${wordsPattern}))` +
    String.raw`(?:(?<suffix>\+?)(?<separator>\s?|[-‑])(?<unit>${unitPattern})${unitEnd}|(?![\p{L}\p{N}]|[-‑]\p{L}))`,
  'gu',
);
const protectedPattern = /```[\s\S]*?```|`[^`\n]*`|\]\([^)\n]*\)|\bhttps?:\/\/[^\s)>]+|<\/?[a-z][^>\n]*>/gi;
const joinPattern = /^(?:\s?[–\-/×]\s?|\s[x]\s|[\s-](?:by|mal|to|bis|or|oder)[\s-]|[-‑]\s(?:to|bis|or|oder)\s)$/i;
const listCommaPattern = /^[-‑]?,\s$/;
const listEndPattern = /^[-‑]?,?\s(?:or|oder)\s$/i;
const spanStartPattern = /(?:^|\P{L})(?:between|zwischen)\s$/iu;
const spanJoinPattern = /^\s(?:and|und)\s$/i;
const dicePattern = /\d*[dw]\d+\s?[+\-−–]\s?$/i;
const countedPattern = /(?:^|\P{L})(?:DC|SG|AC|RK|CR|HG|levels?|Stufe|Grad)\s$/u;
const hundredsPattern = /(?:hundred|thousand)\s(?:and\s(?:an?\s)?)?$/i;
const someHundredPattern =
  /(?:paar|einigen?|mehreren?|wenigen?|vielen?|zwei|drei|vier|fünf|sechs|sieben|acht|neun|\d)\s$/iu;
const unreadWholePattern = /(?:eleven|twelve|teen)\sand\s(?:an?\s)?$/i;
const trailingHalfPattern = new RegExp(String.raw`^\sand\sa\shalf(?![\p{L}\-‑]|\s${unitPattern}${unitEnd})`, 'iu');
const bodyPartWords = /^(?:an?|one|two|ein|eine[mnrs]?|zwei)$/i;
const dativePattern = /(?:^|\P{L})(?:von|aus|mit|bei|nach|in)\s$/iu;
const sentenceEndPatterns: Record<Locale, RegExp> = {
  en: /^[ \t]+[*_]*\p{Lu}/u,
  de: /^[ \t]+[*_]+\p{Lu}/u,
};

const round = (value: number, step: number) => Math.round((value + 1e-9) / step) * step;
const tidy = (value: number) => Number(value.toFixed(3));

function rounded(value: number, unit: Unit): number {
  if (unit.system === MeasurementSystem.Metric) {
    return tidy(round(value, 0.1));
  }
  if (unit === units.mile && value < 1) {
    return tidy(round(value, 0.25)) || tidy(round(value, 0.1));
  }
  return tidy(round(value, value < 3 ? 0.5 : 1)) || tidy(round(value, 0.1));
}

const isWhole = (values: readonly number[], size: number) => values.every((value) => value % size === 0);
const isBelow = (values: readonly number[], limit: number) => {
  const largest = Math.max(...values);
  return largest > 0 && largest < limit;
};

const targetUnits: Record<UnitId, (values: readonly number[]) => UnitId> = {
  inch: () => UnitId.Centimeter,
  foot: (values) => (isBelow(values, 1 / units.foot.metricSize) ? UnitId.Centimeter : UnitId.Meter),
  mile: () => UnitId.Kilometer,
  milePerHour: () => UnitId.KilometerPerHour,
  ounce: () => UnitId.Gram,
  pound: (values) => (isBelow(values, 1) ? UnitId.Gram : UnitId.Kilogram),
  centimeter: (values) => (isWhole(values, 30) ? UnitId.Foot : UnitId.Inch),
  meter: () => UnitId.Foot,
  kilometer: () => UnitId.Mile,
  kilometerPerHour: () => UnitId.MilePerHour,
  gram: (values) => (isWhole(values, 250) ? UnitId.Pound : UnitId.Ounce),
  kilogram: () => UnitId.Pound,
};

function findMeasures(text: string): Measure[] {
  const hidden = [...text.matchAll(protectedPattern)].map((match) => [match.index, match.index + match[0].length]);
  let nextHidden = 0;

  return [...text.matchAll(measurePattern)].flatMap((match) => {
    const { digits, words, suffix = '', separator = '', unit } = match.groups!;
    const start = match.index;
    while (nextHidden < hidden.length && hidden[nextHidden]![1]! <= start) {
      nextHidden += 1;
    }
    const end = start + match[0].length;
    const before = text.slice(Math.max(0, start - 20), start);
    const number = digits ?? words!;
    const value = readNumber(number);
    const word = unit ? readUnit(unit) : null;
    const isArticle = words !== undefined && /^an?$/i.test(words);
    const isIgnored =
      (nextHidden < hidden.length && hidden[nextHidden]![0]! <= start) ||
      dicePattern.test(before) ||
      (isArticle && (word?.language !== Locale.English || /\bof\s$/i.test(before))) ||
      (words !== undefined && word !== null && separator === '') ||
      (words !== undefined && word?.unit === UnitId.Foot && bodyPartWords.test(words)) ||
      (words !== undefined && hundredsPattern.test(before)) ||
      (words !== undefined && /^hundert$/i.test(words) && someHundredPattern.test(before)) ||
      (value < 1 && (hundredsPattern.test(before) || unreadWholePattern.test(before))) ||
      (word !== null && trailingHalfPattern.test(text.slice(end, end + 30))) ||
      ((word === null || isMixedNumber(number)) && countedPattern.test(before));
    return isIgnored
      ? []
      : [
          {
            start,
            end,
            value,
            isWord: words !== undefined,
            suffix,
            separator,
            unitText: unit ?? '',
            word,
          },
        ];
  });
}

function joinMeasures(text: string, measures: readonly Measure[]): Measure[][] {
  const chains: Measure[][] = [];
  const betweens = measures.map(({ start }, index) => (index > 0 ? text.slice(measures[index - 1]!.end, start) : ''));
  const isListed = betweens.map(() => false);
  for (let index = measures.length - 2; index > 0; index -= 1) {
    isListed[index] =
      measures[index]!.word === null &&
      listCommaPattern.test(betweens[index]!) &&
      (isListed[index + 1]! || listEndPattern.test(betweens[index + 1]!));
  }

  measures.forEach((measure, index) => {
    const previous = measures[index - 1];
    const between = betweens[index]!;
    const isInList = isListed[index]! || (isListed[index - 1] === true && listEndPattern.test(between));
    const isSpan =
      previous !== undefined &&
      spanJoinPattern.test(between) &&
      spanStartPattern.test(text.slice(Math.max(0, previous.start - 10), previous.start));
    if (previous && (joinPattern.test(between) || isSpan || isInList)) {
      chains.at(-1)!.push(measure);
    } else {
      chains.push([measure]);
    }
  });

  return chains.flatMap((chain) => {
    const groups: Measure[][] = [];
    let unit: UnitId | null = null;
    for (const measure of [...chain].reverse()) {
      const own: UnitId | null = measure.word?.unit ?? unit;
      if (own === null) {
        continue;
      }
      if (own === unit) {
        groups[0]!.unshift(measure);
      } else {
        groups.unshift([measure]);
      }
      unit = own;
    }
    return groups;
  });
}

function unitName(target: UnitId, value: string, measure: Measure, language: Locale, before: string): string {
  const { names, symbol, system } = units[target];
  const { word, separator, unitText } = measure;
  const { singular, plural, dative = plural } = names[language];

  if (word!.language === null) {
    return language === Locale.German && system === MeasurementSystem.Imperial
      ? value === '1'
        ? singular
        : plural
      : symbol;
  }
  const isCompound = separator !== '' && separator.trim() !== '';
  if (language === Locale.English) {
    const name = isCompound || value === '1' || (word!.isSingular && measure.value > 1) ? singular : plural;
    return /^[A-Z]/.test(unitText) ? `${name[0]!.toUpperCase()}${name.slice(1)}` : name;
  }
  if (isCompound || value === '1') {
    return singular;
  }
  const isDative = word!.isDative || (word!.unit === UnitId.Foot && dativePattern.test(before));
  return isDative ? dative : plural;
}

function withArticle(before: string, value: string): string {
  const needsAn = /^(?:8|11(?![\d,])|18(?![\d,]))/.test(value);
  return before.replace(/(?<!\p{L})([Aa])n?(\s)$/u, (_, article: string, space: string) => {
    return `${article}${needsAn ? 'n' : ''}${space}`;
  });
}

export function convertText(text: string, { system, language: defaultLanguage }: ConvertOptions): string {
  if (!/\p{L}/u.test(text)) {
    return text;
  }

  let result = '';
  let position = 0;

  for (const group of joinMeasures(text, findMeasures(text))) {
    const { word, end } = group.at(-1)!;
    const source = units[word!.unit];
    if (source.system === system) {
      continue;
    }
    const hasDecimalComma = group.some(({ start, end }) => /\d,\d(?!\d\d)/.test(text.slice(start, end)));
    const language = word!.language ?? (hasDecimalComma ? Locale.German : defaultLanguage);
    const target = targetUnits[word!.unit](group.map(({ value }) => value));
    const factor = source.metricSize / units[target].metricSize;

    group.forEach((measure, index) => {
      const before = text.slice(Math.max(0, group[0]!.start - 12), group[0]!.start);
      const value = writeNumber(rounded(measure.value * factor, units[target]), language);
      result += text.slice(position, measure.start);
      if (index === 0 && language === Locale.English) {
        result = withArticle(result, value);
      }
      result += value + measure.suffix;
      position = measure.end;
      if (measure.word) {
        result += measure.separator + unitName(target, value, measure, language, before);
      }
    });

    const rest = text.slice(end);
    if (word!.language === null && text[end - 1] === '.' && !result.endsWith('.')) {
      result += sentenceEndPatterns[language].test(rest) ? '.' : '';
    } else if (result.endsWith('.') && rest.startsWith('.')) {
      position += 1;
    }
  }

  return result + text.slice(position);
}
