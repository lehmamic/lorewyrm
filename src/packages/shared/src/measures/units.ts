import { Locale } from '../i18n/locale';
import { MeasurementSystem } from './measurement-system';

export const UnitId = {
  Inch: 'inch' as UnitId,
  Foot: 'foot' as UnitId,
  Mile: 'mile' as UnitId,
  MilePerHour: 'milePerHour' as UnitId,
  Ounce: 'ounce' as UnitId,
  Pound: 'pound' as UnitId,
  Centimeter: 'centimeter' as UnitId,
  Meter: 'meter' as UnitId,
  Kilometer: 'kilometer' as UnitId,
  KilometerPerHour: 'kilometerPerHour' as UnitId,
  Gram: 'gram' as UnitId,
  Kilogram: 'kilogram' as UnitId,
};
export type UnitId =
  | 'inch'
  | 'foot'
  | 'mile'
  | 'milePerHour'
  | 'ounce'
  | 'pound'
  | 'centimeter'
  | 'meter'
  | 'kilometer'
  | 'kilometerPerHour'
  | 'gram'
  | 'kilogram';

type UnitNames = { singular: string; plural: string; dative?: string };

export type Unit = {
  system: MeasurementSystem;
  metricSize: number;
  symbol: string;
  names: Record<Locale, UnitNames>;
};

const { Metric, Imperial } = MeasurementSystem;

const same = (name: string): UnitNames => ({ singular: name, plural: name });
const plain = (name: string): UnitNames => ({ singular: name, plural: `${name}s` });
const meterLike = (name: string): UnitNames => ({ ...same(name), dative: `${name}n` });

export const units: Record<UnitId, Unit> = {
  inch: {
    system: Imperial,
    metricSize: 0.025,
    symbol: 'in.',
    names: { en: { singular: 'inch', plural: 'inches' }, de: same('Zoll') },
  },
  foot: {
    system: Imperial,
    metricSize: 0.3,
    symbol: 'ft.',
    names: { en: { singular: 'foot', plural: 'feet' }, de: same('Fuß') },
  },
  mile: {
    system: Imperial,
    metricSize: 1600,
    symbol: 'mi.',
    names: { en: plain('mile'), de: { singular: 'Meile', plural: 'Meilen' } },
  },
  milePerHour: {
    system: Imperial,
    metricSize: 1600,
    symbol: 'mph',
    names: {
      en: { singular: 'mile per hour', plural: 'miles per hour' },
      de: { singular: 'Meile pro Stunde', plural: 'Meilen pro Stunde' },
    },
  },
  ounce: {
    system: Imperial,
    metricSize: 0.03,
    symbol: 'oz.',
    names: { en: plain('ounce'), de: { singular: 'Unze', plural: 'Unzen' } },
  },
  pound: { system: Imperial, metricSize: 0.5, symbol: 'lb.', names: { en: plain('pound'), de: same('Pfund') } },
  centimeter: {
    system: Metric,
    metricSize: 0.01,
    symbol: 'cm',
    names: { en: plain('centimeter'), de: meterLike('Zentimeter') },
  },
  meter: { system: Metric, metricSize: 1, symbol: 'm', names: { en: plain('meter'), de: meterLike('Meter') } },
  kilometer: {
    system: Metric,
    metricSize: 1000,
    symbol: 'km',
    names: { en: plain('kilometer'), de: meterLike('Kilometer') },
  },
  kilometerPerHour: {
    system: Metric,
    metricSize: 1000,
    symbol: 'km/h',
    names: {
      en: { singular: 'kilometer per hour', plural: 'kilometers per hour' },
      de: same('Kilometer pro Stunde'),
    },
  },
  gram: { system: Metric, metricSize: 0.001, symbol: 'g', names: { en: plain('gram'), de: same('Gramm') } },
  kilogram: { system: Metric, metricSize: 1, symbol: 'kg', names: { en: plain('kilogram'), de: same('Kilogramm') } },
};

export type UnitWord = { unit: UnitId; language: Locale | null; isSingular: boolean; isDative: boolean };

const symbolPattern = String.raw`mph|km/h|(?:ft|lbs?|mi|oz)\.?|in\.|[ck]?m|k?g`;
const englishPattern =
  '[Mm]iles? per hour|[Kk]ilomet(?:er|re)s? per hour|' +
  '[Ff]oot|[Ff]eet|[Ii]nch(?:es)?|[Mm]iles?|[Pp]ounds?|[Oo]unces?|' +
  '(?:[Mm]et|[Cc]entimet|[Kk]ilomet)(?:er|re)s?|(?:[Gg]ram|[Kk]ilogram)s?';
const germanPattern =
  'Meilen? pro Stunde|Kilometer pro Stunde|' +
  'Fuß|Fuss|Zoll|Meilen?|Pfund|Unzen?|(?:Meter|Zentimeter|Kilometer)n?|Gramm|Kilogramm';

export const unitPattern = `(?:${germanPattern}|${englishPattern}|${symbolPattern})`;

const symbols: Record<string, UnitId> = {
  ft: UnitId.Foot,
  in: UnitId.Inch,
  mi: UnitId.Mile,
  mph: UnitId.MilePerHour,
  oz: UnitId.Ounce,
  lb: UnitId.Pound,
  lbs: UnitId.Pound,
  cm: UnitId.Centimeter,
  m: UnitId.Meter,
  km: UnitId.Kilometer,
  'km/h': UnitId.KilometerPerHour,
  g: UnitId.Gram,
  kg: UnitId.Kilogram,
};

const words = new Map<string, UnitWord>();

for (const [id, { names }] of Object.entries(units) as Array<[UnitId, Unit]>) {
  const { singular, plural, dative } = names.de;
  words.set(plural, { unit: id, language: Locale.German, isSingular: false, isDative: false });
  words.set(singular, { unit: id, language: Locale.German, isSingular: true, isDative: false });
  if (dative) {
    words.set(dative, { unit: id, language: Locale.German, isSingular: false, isDative: true });
  }
  words.set(names.en.plural, { unit: id, language: Locale.English, isSingular: false, isDative: false });
  words.set(names.en.singular, { unit: id, language: Locale.English, isSingular: true, isDative: false });
}
words.set('Fuss', words.get('Fuß')!);

export function readUnit(text: string): UnitWord {
  const symbol = symbols[text.replace('.', '')];
  return symbol
    ? { unit: symbol, language: null, isSingular: false, isDative: false }
    : (words.get(text) ?? words.get(text.toLowerCase().replace('metre', 'meter'))!);
}
