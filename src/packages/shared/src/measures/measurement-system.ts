import type { Locale } from '../i18n/locale';

export const MeasurementSystem = {
  Metric: 'metric' as MeasurementSystem,
  Imperial: 'imperial' as MeasurementSystem,
};
export type MeasurementSystem = 'metric' | 'imperial';

const systemOfLocale: Record<Locale, MeasurementSystem> = {
  de: MeasurementSystem.Metric,
  en: MeasurementSystem.Imperial,
};

export function defaultMeasurementSystem(locale: Locale): MeasurementSystem {
  return systemOfLocale[locale];
}

export function isMeasurementSystem(value: string | null | undefined): value is MeasurementSystem {
  return Object.values(MeasurementSystem).some((system) => system === value);
}
