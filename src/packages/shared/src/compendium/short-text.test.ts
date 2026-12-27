import { describe, expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

import { Locale } from '../i18n/locale';
import { convertText } from '../measures/convert-text';
import { MeasurementSystem } from '../measures/measurement-system';
import { optionTextOf, ruleShortTextOf, shortTextOf } from './short-text';

const asWritten = (text: string) => text;
const metric = (text: string, language?: string) =>
  convertText(text, {
    system: MeasurementSystem.Metric,
    language: language === 'en' ? Locale.English : Locale.German,
  });
const localize = (text: { en?: string }) => text.en ?? '';

describe('shortTextOf', () => {
  it('takes the summary over the description', () => {
    expect(shortTextOf({ summary: 'In short.', description: 'At length.' }, asWritten)).toBe('In short.');
  });

  it('shortens the start of the description without its facts and Markdown', () => {
    const description = `**Range:** 60 feet\n\nA **mote** of fire. ${'Much more. '.repeat(60)}`;

    const short = shortTextOf({ description }, asWritten)!;

    expect(short).toMatch(/^A mote of fire\. Much more\..*…$/);
    expect(short.length).toBeLessThanOrEqual(241);
  });

  it('has no text without both, and for a description of facts only', () => {
    expect(shortTextOf({}, asWritten)).toBeNull();
    expect(shortTextOf({ description: '**AC** 11\n\n**HP** 9' }, asWritten)).toBeNull();
  });

  it('converts measures with the language of the text that is shown, before cutting', () => {
    const texts = { summaryLanguage: 'de', description: 'It reaches 30 feet.', language: 'en' };

    expect(shortTextOf({ ...texts, summary: 'Reichweite 30 Fuß.' }, metric)).toBe('Reichweite 9 Meter.');
    expect(shortTextOf(texts, metric)).toBe('It reaches 9 meters.');
  });

  it('reads the texts of a rule entry in the chosen language', () => {
    const entry: Entry = { id: 'demo:spell:a', type: 'spell', name: { en: 'A' }, summary: { en: 'Short.' } };

    expect(ruleShortTextOf(entry, localize, asWritten)).toBe('Short.');
  });
});

describe('optionTextOf', () => {
  it('takes the summary, else the beginning of the description', () => {
    const description = { en: 'Long. '.repeat(80).trim() };

    expect(optionTextOf({ summary: { en: 'Short.' }, description }, localize, asWritten)).toBe('Short.');
    expect(optionTextOf({ description }, localize, asWritten)).toMatch(/^Long\. .*…$/);
    expect(optionTextOf({}, localize, asWritten)).toBeUndefined();
  });
});
