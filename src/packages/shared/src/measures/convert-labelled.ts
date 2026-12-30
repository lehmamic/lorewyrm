import { type ConvertOptions, convertText } from './convert-text';
import { readUnit, unitPattern } from './units';

export type Labelled = { label: string; value: string };

const labelPattern = new RegExp(String.raw`^(.*\()(${unitPattern})\)$`, 'u');
const unitInLabel = new RegExp(String.raw`^(.*?)\s*\((${unitPattern})\)$`, 'u');
const symbolOf = { foot: 'ft.', inch: 'in.', mile: 'mi.', milePerHour: 'mph', ounce: 'oz.', pound: 'lb.' } as Record<
  string,
  string
>;

export function convertLabelled({ label, value }: Labelled, options: ConvertOptions): Labelled {
  const [, name, unit] = labelPattern.exec(label) ?? [];

  if (!name || !unit) {
    return { label, value: convertText(value, options) };
  }
  if (!/^\d+(?:[.,]\d+)?$/.test(value)) {
    return { label, value };
  }
  const word = readUnit(unit);
  const source = symbolOf[word.unit] ?? unit;
  const measure = `${value} ${source}`;
  const converted = convertText(measure, { ...options, language: word.language ?? options.language });
  const split = converted.indexOf(' ');
  return converted === measure
    ? { label, value }
    : { label: `${name}${converted.slice(split + 1)})`, value: converted.slice(0, split) };
}

export function unitAtValue({ label, value }: Labelled): Labelled {
  const [, name, unit] = unitInLabel.exec(label) ?? [];
  return name && unit && /^-?\d+(?:[.,]\d+)?$/.test(value)
    ? { label: name, value: `${value} ${unit}` }
    : { label, value };
}
