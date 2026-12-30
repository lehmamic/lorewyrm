import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { convertLabelled, unitAtValue } from './convert-labelled';
import { MeasurementSystem } from './measurement-system';

const metric = { system: MeasurementSystem.Metric, language: Locale.English };
const imperial = { system: MeasurementSystem.Imperial, language: Locale.German };

describe('convertLabelled', () => {
  it.each([
    [{ label: 'Speed (ft.)', value: '30' }, metric, { label: 'Speed (m)', value: '9' }],
    [
      { label: 'Dunkelsicht (Fuß)', value: '25' },
      { ...metric, language: Locale.German },
      { label: 'Dunkelsicht (m)', value: '7,5' },
    ],
    [{ label: 'Tempo (m)', value: '9' }, imperial, { label: 'Tempo (Fuß)', value: '30' }],
    [{ label: 'Tempo (km/h)', value: '8' }, imperial, { label: 'Tempo (Meilen pro Stunde)', value: '5' }],
    [{ label: 'Speed (mph)', value: '5' }, metric, { label: 'Speed (km/h)', value: '8' }],
    [
      { label: 'Geschwindigkeit (Meilen pro Stunde)', value: '5' },
      { ...metric, language: Locale.German },
      { label: 'Geschwindigkeit (km/h)', value: '8' },
    ],
    [{ label: 'Load (lb.)', value: '15' }, metric, { label: 'Load (kg)', value: '7.5' }],
    [{ label: 'Range', value: '30 ft.' }, metric, { label: 'Range', value: '9 m' }],
  ])('converts %o', (source, options, expected) => {
    expect(convertLabelled(source, options)).toEqual(expected);
  });

  it.each([
    { label: 'Speed (ft.)', value: '—' },
    { label: 'Strength', value: '15' },
    { label: 'Speed (m)', value: '9' },
  ])('leaves %o', (source) => {
    expect(convertLabelled(source, metric)).toEqual(source);
  });
});

describe('unitAtValue', () => {
  const metricGerman = { ...metric, language: Locale.German };

  it.each([
    [{ label: 'Darkvision (ft.)', value: '120' }, imperial, { label: 'Darkvision', value: '120 ft.' }],
    [{ label: 'Dunkelsicht (Fuß)', value: '120' }, imperial, { label: 'Dunkelsicht', value: '120 Fuß' }],
    [{ label: 'Darkvision (ft.)', value: '60' }, metric, { label: 'Darkvision', value: '18 m' }],
    [{ label: 'Dunkelsicht (Fuß)', value: '25' }, metricGerman, { label: 'Dunkelsicht', value: '7,5 m' }],
  ])('moves the unit of %o to the value', (source, options, expected) => {
    expect(unitAtValue(convertLabelled(source, options))).toEqual(expected);
  });

  it.each([
    { label: 'Passive watchfulness', value: '12' },
    { label: 'Charges (daily)', value: '3' },
    { label: 'Darkvision (ft.)', value: '—' },
  ])('leaves %o', (source) => {
    expect(unitAtValue(source)).toEqual(source);
  });
});
