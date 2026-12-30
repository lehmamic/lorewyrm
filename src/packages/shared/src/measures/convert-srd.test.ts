import { describe, expect, it } from 'vitest';

import { isLocale, Locale } from '../i18n/locale';
import { testEntries } from '../test/test-plugin-host';
import { convertText } from './convert-text';
import { MeasurementSystem } from './measurement-system';

const { Metric, Imperial } = MeasurementSystem;

const remaining = {
  [Imperial]:
    /(?<!\d*[dW]\d*)(?<!\d ?[+] ?\d*)(?<![\p{L}\d])\d+[\s-](?:feet|foot|ft|inch|inches|miles?|mph|pounds?|lb|ounces?)(?!\p{L})/gu,
  [Metric]:
    /(?<![\p{L}\d])(?:\d+|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf)[\s-](?:(?:Zenti|Kilo)?[Mm]etern?|(?:Kilo)?[Gg]ramm|km\/h|k?m|cm|k?g)(?!\p{L})/gu,
};

type SrdText = { text: string; language: Locale };

function textsOf(value: unknown, language: Locale): SrdText[] {
  if (typeof value === 'string') {
    return [{ text: value, language }];
  }
  return value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) => textsOf(child, isLocale(key) ? key : language))
    : [];
}

const texts = textsOf(testEntries('dnd-2024'), Locale.English);

describe.each([
  { system: Metric, source: Imperial, minimum: 400 },
  { system: Imperial, source: Metric, minimum: 400 },
])('the SRD in $system', ({ system, source, minimum }) => {
  const converted = texts.map(({ text, language }) => ({
    text,
    language,
    result: convertText(text, { system, language }),
  }));

  it('leaves no measure of the other system', () => {
    expect(converted.filter(({ text, result }) => text !== result).length).toBeGreaterThan(minimum);
    expect(converted.flatMap(({ result }) => result.match(remaining[source]) ?? [])).toEqual([]);
  });

  it('changes nothing the second time', () => {
    const changed = converted.filter(({ result, language }) => convertText(result, { system, language }) !== result);

    expect(changed).toEqual([]);
  });
});
