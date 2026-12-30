import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { convertText } from './convert-text';
import { MeasurementSystem } from './measurement-system';

const toMetric = (text: string, language: Locale = Locale.English) =>
  convertText(text, { system: MeasurementSystem.Metric, language });
const toImperial = (text: string, language: Locale = Locale.German) =>
  convertText(text, { system: MeasurementSystem.Imperial, language });

describe('imperial to metric', () => {
  it.each([
    ['a 10-foot-radius Sphere', 'a 3-meter-radius Sphere'],
    ['3 ft. × 5 ft.', '0.9 m × 1.5 m'],
    ['80/320 ft.', '24/96 m'],
    ['Thrown (20/60 ft.)', 'Thrown (6/18 m)'],
    ['a 60-foot Cone', 'an 18-meter Cone'],
    ['An 80-foot line', 'A 24-meter line'],
    ['within 5 feet of you', 'within 1.5 meters of you'],
    ['5 to 20 feet', '1.5 to 6 meters'],
    ['between 5 and 100 feet', 'between 1.5 and 30 meters'],
    ['5–10 feet', '1.5–3 meters'],
    ['10 by 10 feet', '3 by 3 meters'],
    ['a 10-foot-by-10-foot room', 'a 3-meter-by-3-meter room'],
    ['1 foot thick', '30 centimeters thick'],
    ['1 inch to 10 feet', '2.5 centimeters to 3 meters'],
    ['6 inches', '15 centimeters'],
    ['spaced 1/2-inch apart', 'spaced 1.3-centimeter apart'],
    ['1,000 feet', '300 meters'],
    ['5,280 feet', '1,584 meters'],
    ['1 mile', '1.6 kilometers'],
    ['a speed of 1½ mph', 'a speed of 2.4 km/h'],
    ['5 miles per hour', '8 kilometers per hour'],
    ['half a mile', '0.8 kilometers'],
    ['a half-mile', 'a 0.8-kilometer'],
    ['one or two miles', '1.6 or 3.2 kilometers'],
    ['1/4 mile', '0.4 kilometers'],
    ['½ mile', '0.8 kilometers'],
    ['1 pound', '0.5 kilograms'],
    ['half a pound', '250 grams'],
    ['weighs an ounce', 'weighs 30 grams'],
    ['60 lb.', '30 kg'],
    ['1d10 × 10 feet', '1d10 × 3 meters'],
    ['moved 20+ feet', 'moved 6+ meters'],
    ['a 10-Foot Pole', 'a 3-Meter Pole'],
    ['30\u00a0feet', '9\u00a0meters'],
    ['one and a half miles', '2.4 kilometers'],
    ['a one-and-a-half-mile walk', 'a 2.4-kilometer walk'],
    ['two and a half feet', '75 centimeters'],
    ['1 and 1/2 miles', '2.4 kilometers'],
    ['1 ½ miles', '2.4 kilometers'],
    ['2 and a half miles', '4 kilometers'],
    ['5 miles and a half mile', '8 kilometers and a 0.8 kilometers'],
    ['between one and a half and three miles', 'between 2.4 and 4.8 kilometers'],
    ['10, 20, or 30 feet', '3, 6, or 9 meters'],
    ['10, 20 or 30 feet', '3, 6 or 9 meters'],
    ['5-, 10-, or 15-foot', '1.5-, 3-, or 4.5-meter'],
    ['a 5- or 10-foot square', 'a 1.5- or 3-meter square'],
    ['one hundred feet', '30 meters'],
    ['a hundred pounds', '50 kilograms'],
    ['a hundred-foot drop', 'a 30-meter drop'],
    ['sixty feet', '18 meters'],
    ['twenty-five feet', '7.5 meters'],
    ['a twenty-five-foot rope', 'a 7.5-meter rope'],
    ['twenty five-foot squares', 'twenty 1.5-meter squares'],
    ['between fifty and a hundred feet', 'between 15 and 30 meters'],
  ])('%s', (source, expected) => {
    expect(toMetric(source)).toBe(expected);
  });

  it.each([
    ['30 Fuß', '9 Meter'],
    ['von 30 Fuß', 'von 9 Metern'],
    ['5 Fuß', '1,5 Meter'],
    ['1 Meile', '1,6 Kilometer'],
    ['drei Meilen', '4,8 Kilometer'],
    ['10-Fuß-Radius', '3-Meter-Radius'],
    ['5 Pfund', '2,5 Kilogramm'],
    ['30 ft.', '9 m'],
    ['Reichweite 5 ft. *Treffer:*', 'Reichweite 1,5 m. *Treffer:*'],
  ])('%s in German', (source, expected) => {
    expect(toMetric(source, Locale.German)).toBe(expected);
  });

  it.each([
    ['30 ft., Fly 60 ft.', '9 m, Fly 18 m'],
    ['reach 5 ft. *Hit:* 7', 'reach 1.5 m. *Hit:* 7'],
    ['reach 5 ft. Hit: 7', 'reach 1.5 m. Hit: 7'],
    ['Darkvision 60 ft.; Passive 12', 'Darkvision 18 m; Passive 12'],
  ])('keeps the period only at the end of a sentence: %s', (source, expected) => {
    expect(toMetric(source)).toBe(expected);
  });
});

describe('metric to imperial', () => {
  it.each([
    ['0–210 cm', '0–7 Fuß'],
    ['Klein (60–120\u00a0cm)', 'Klein (2–4\u00a0Fuß)'],
    ['18 Metern', '60 Fuß'],
    ['7,5/15 m', '25/50 Fuß'],
    ['1,5 m', '5 Fuß'],
    ['15 mal 15 Metern', '50 mal 50 Fuß'],
    ['90 mal 60 mal 60 Zentimeter', '3 mal 2 mal 2 Fuß'],
    ['zwischen 1,5 und 30 Metern', 'zwischen 5 und 100 Fuß'],
    ['sechs Metern', '20 Fuß'],
    ['als Drei-Meter-Stange', 'als 10-Fuß-Stange'],
    ['2W12 mal 1,6 Kilometern', '2W12 mal 1 Meile'],
    ['0,8 Kilometer', '0,5 Meilen'],
    ['12,8 km/h', '8 Meilen pro Stunde'],
    ['1,6 km/h', '1 Meile pro Stunde'],
    ['4,8 Kilometer pro Stunde', '3 Meilen pro Stunde'],
    ['acht Kilometern', '5 Meilen'],
    ['2,5 Zentimeter', '1 Zoll'],
    ['einen halben Zentimeter', '0,2 Zoll'],
    ['0,4 Kilometer', '0,25 Meilen'],
    ['1,6 Kilometer', '1 Meile'],
    ['3, 6 oder 9 Meter', '10, 20 oder 30 Fuß'],
    ['hundert Meter', '333 Fuß'],
    ['Hundert Meter', '333 Fuß'],
    ['sechzig Meter', '200 Fuß'],
    ['zweieinhalb Meter', '8 Fuß'],
    ['zwei und einen halben Meter', '8 Fuß'],
    ['22,5 Kilogramm', '45 Pfund'],
    ['4.000 Kilogramm', '8.000 Pfund'],
    ['250 Gramm', '0,5 Pfund'],
    ['rund 30 Gramm', 'rund 1 Unze'],
    ['Reichweite 1,5 m. *Treffer:*', 'Reichweite 5 Fuß. *Treffer:*'],
  ])('%s', (source, expected) => {
    expect(toImperial(source)).toBe(expected);
  });

  it.each([
    ['0–210 cm', '0–7 ft.'],
    ['15 cm', '6 in.'],
    ['18 meters', '60 feet'],
    ['a 1.5-meter square', 'a 5-foot square'],
    ['reach 1.5 m. Hit', 'reach 5 ft. Hit'],
    ['1.6 km', '1 mi.'],
    ['6.4 km/h', '4 mph'],
    ['30 kg', '60 lb.'],
  ])('%s in English', (source, expected) => {
    expect(toImperial(source, Locale.English)).toBe(expected);
  });
});

describe('texts that stay as they are', () => {
  it.each([
    'level 3 and 10',
    'DC 15',
    '20/60',
    'on foot',
    'stands on two feet',
    'at your feet',
    'every foot',
    'a foot',
    '1d10 miles',
    '1d6 + 1 ounces',
    '400 square feet',
    'the number of feet',
    'a mile and a half',
    'a mile and a half away',
    'two miles and a half',
    'twelve and a half miles',
    'twelve and 1/2 miles',
    'two hundred feet',
    'a few hundred feet',
    'a hundred and fifty feet',
    'one hundred twenty feet',
    'a hundred and a half miles',
    '9 m, 18 meters',
    '[pole](/items/10-foot-pole)',
    '[pole](https://example.com/5 feet)',
    '`30 feet`',
    'https://example.com/a?q=30-feet',
    '',
  ])('%s', (text) => {
    expect(toMetric(text)).toBe(text);
  });

  it.each([
    '9 Quadratmeter',
    '5 M',
    '2 g/h',
    '10 m²',
    'Für jeden Meter',
    'die Anzahl an Metern',
    'ein paar hundert Meter',
    'hundertfünfzig Meter',
    'jede Stufe 3 und 5',
    '30 Fuß',
  ])('%s to imperial', (text) => {
    expect(toImperial(text)).toBe(text);
  });

  it('converts only the number that has the unit', () => {
    expect(toMetric('level 3 and 10 feet')).toBe('level 3 and 3 meters');
    expect(toMetric('DC 15 or 10 feet')).toBe('DC 15 or 3 meters');
    expect(toMetric('ten 10-foot squares')).toBe('ten 3-meter squares');
    expect(toMetric('AC 15, 5 ft.')).toBe('AC 15, 1.5 m');
    expect(toMetric('AC 15, 5 or 10 feet')).toBe('AC 15, 1.5 or 3 meters');
    expect(toMetric('on a 3, 10 feet or 20 feet')).toBe('on a 3, 3 meters or 6 meters');
    expect(toMetric('5 feet and a half-elf')).toBe('1.5 meters and a half-elf');
  });

  it('converts the text of a link but not its target', () => {
    expect(toMetric('[a 10-foot pole](/items/10-foot-pole) within 5 feet')).toBe(
      '[a 3-meter pole](/items/10-foot-pole) within 1.5 meters',
    );
  });
});
