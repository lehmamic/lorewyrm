import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { convertLabelled } from './convert-labelled';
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
