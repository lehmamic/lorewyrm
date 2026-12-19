import { isJsonObject, parseJson } from './parse-json';

export type SpellData = {
  level: number | null;
  castingTime: string | null;
  range: string | null;
  duration: string | null;
  components: string | null;
  isConcentration: boolean;
  isRitual: boolean;
  hasMaterial: boolean;
};

const componentLetters = [
  ['verbal', 'V'],
  ['somatic', 'S'],
  ['material', 'M'],
] as const;

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function componentsOf(value: unknown): string | null {
  if (!isJsonObject(value)) {
    return textOf(value);
  }

  const letters = componentLetters.filter(([key]) => value[key] === true).map(([, letter]) => letter);
  const material = textOf(value.materialText);
  return letters.length === 0 ? null : `${letters.join(', ')}${material ? ` (${material})` : ''}`;
}

export function parseSpellData(json: string | null | undefined): SpellData | null {
  return readSpellData(parseJson(json));
}

export function readSpellData(data: unknown): SpellData | null {
  if (!isJsonObject(data)) {
    return null;
  }

  const level = typeof data.level === 'number' && Number.isInteger(data.level) ? data.level : null;

  if (level === null && textOf(data.school) === null) {
    return null;
  }

  return {
    level,
    castingTime: textOf(data.castingTime),
    range: textOf(data.range),
    duration: textOf(data.duration),
    components: componentsOf(data.components),
    isConcentration: data.concentration === true,
    isRitual: data.ritual === true,
    hasMaterial: isJsonObject(data.components) && data.components.material === true,
  };
}
