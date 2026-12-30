export type StatblockValues = Record<string, unknown>;

export type MappedStatblock = { data: StatblockValues; warnings: string[] };

const abilities = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

const sizes = new Map([
  ['winzig', 'tiny'],
  ['klein', 'small'],
  ['mittelgroß', 'medium'],
  ['groß', 'large'],
  ['riesig', 'huge'],
  ['gigantisch', 'gargantuan'],
]);

const sizeIds = new Set(sizes.values());
const sizeAlternative = /^(\S+)\s+(?:oder|or)\s+(\S+)(?:\s+(.*))?$/is;

const skills = new Map([
  ['akrobatik', 'acrobatics'],
  ['arkane kunde', 'arcana'],
  ['athletik', 'athletics'],
  ['auftreten', 'performance'],
  ['einschüchtern', 'intimidation'],
  ['fingerfertigkeit', 'sleight-of-hand'],
  ['geschichte', 'history'],
  ['heilkunde', 'medicine'],
  ['heimlichkeit', 'stealth'],
  ['mit tieren umgehen', 'animal-handling'],
  ['motiv erkennen', 'insight'],
  ['nachforschungen', 'investigation'],
  ['naturkunde', 'nature'],
  ['religion', 'religion'],
  ['täuschen', 'deception'],
  ['überlebenskunst', 'survival'],
  ['überzeugen', 'persuasion'],
  ['wahrnehmung', 'perception'],
]);

const skillIds = new Set(skills.values());

const challengeRatings = new Set([
  'none',
  '0-without-xp',
  '1/8',
  '1/4',
  '1/2',
  ...Array.from({ length: 31 }, (_, rating) => String(rating)),
]);

const textKeys = new Map([
  ['type', 'type'],
  ['alignment', 'alignment'],
  ['speed', 'speed'],
  ['vulnerabilities', 'vulnerabilities'],
  ['resistances', 'resistances'],
  ['immunities', 'immunities'],
  ['gear', 'gear'],
  ['senses', 'senses'],
  ['languages', 'languages'],
  ['traits', 'traits'],
  ['actions', 'actions'],
  ['bonus', 'bonusActions'],
  ['reactions', 'reactions'],
  ['legendary', 'legendaryActions'],
]);

const ownRules = new Set(['size', 'cr', 'ac', 'hp', 'hpFormula', 'abilities', 'saves', 'skills', 'system']);

export function toDndStatblock(source: StatblockValues): MappedStatblock {
  const data: StatblockValues = {};
  const warnings: string[] = [];
  const unknown = (what: string, value: unknown) =>
    warnings.push(`The ${what} "${typeof value === 'string' ? value : JSON.stringify(value)}" is not known.`);

  const size = textOf(source['size']);
  const { id: sizeId, type } = sizeAndType(size, textOf(source['type']));
  if (sizeId) {
    data['size'] = sizeId;
  } else if (size) {
    unknown('size', size);
  }

  const rating = textOf(source['cr']) || '0';
  if (challengeRatings.has(rating)) {
    data['cr'] = rating;
  } else {
    unknown('challenge rating', rating);
  }

  for (const key of ['ac', 'hp']) {
    const value = source[key];
    if (Number.isInteger(value)) {
      data[key] = value;
    } else if (textOf(value)) {
      unknown(`value of ${key}`, value);
    }
  }

  const dice = textOf(source['hpFormula']).replace(/(\d)\s*w\s*(?=\d)/gi, '$1d');
  if (dice) {
    data['hpDice'] = dice;
  }

  const scores = Object.entries((source['abilities'] ?? {}) as StatblockValues);
  const known = scores.filter(([id, score]) => abilities.includes(id) && Number.isInteger(score));
  scores.filter((entry) => !known.includes(entry)).forEach(([id, score]) => unknown(`ability ${id}`, score));
  if (known.length > 0) {
    data['abilities'] = Object.fromEntries(known.map(([id, score]) => [id, { score }]));
  }

  const saves = (source['saves'] ?? []) as unknown[];
  saves.filter((save) => !abilities.includes(save as string)).forEach((save) => unknown('save', save));
  const knownSaves = abilities.filter((ability) => saves.includes(ability));
  if (knownSaves.length > 0) {
    data['saves'] = knownSaves;
  }

  const rows = skillRows(textOf(source['skills']), (skill) => unknown('skill', skill));
  if (rows.length > 0) {
    data['skills'] = rows;
  }

  for (const [key, value] of Object.entries(source)) {
    const target = textKeys.get(key);
    const text = key === 'type' ? type : textOf(value);
    if (target && text) {
      data[target] = text;
    } else if (key === 'from' && text) {
      warnings.push(`The reference to "${text}" was left out, its values are already copied.`);
    } else if (!target && !ownRules.has(key) && text) {
      warnings.push(`The field "${key}" is not supported.`);
    }
  }

  return { data, warnings };
}

function textOf(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).replaceAll('\r\n', '\n').trim() : '';
}

function sizeIdOf(text: string): string | undefined {
  const word = text.toLowerCase();
  return sizeIds.has(word) ? word : (sizes.get(word) ?? sizes.get(word.replace(/e[mnrs]?$/, '')));
}

function sizeAndType(size: string, type: string): { id: string | undefined; type: string } {
  for (const [text, isInType] of [
    [size, false],
    [`${size} ${type}`, true],
  ] as const) {
    const [, first = '', second = '', rest = ''] = sizeAlternative.exec(text) ?? [];
    const ids = [sizeIdOf(first), sizeIdOf(second)];
    if (ids.includes('small') && ids.includes('medium')) {
      return { id: 'small-or-medium', type: isInType ? rest : type };
    }
  }
  return { id: sizeIdOf(size), type };
}

function skillIdOf(name: string): string | undefined {
  const word = name.trim().toLowerCase();
  const id = word.replace(/\s+/g, '-');
  return skillIds.has(id) ? id : skills.get(word);
}

function skillRows(text: string, onUnknown: (skill: string) => void): { id: string; bonus: number }[] {
  const rows = new Map<string, number>();
  for (const part of text.split(/[,;\n]/).map((entry) => entry.trim())) {
    if (!part) {
      continue;
    }
    const [, name = '', sign, digits] = /^(.+?)\s*([+\-−–])\s*(\d+)$/.exec(part) ?? [];
    const id = skillIdOf(name);
    if (id) {
      rows.set(id, sign === '+' ? Number(digits) : -Number(digits));
    } else {
      onUnknown(part);
    }
  }
  return [...rows].map(([id, bonus]) => ({ id, bonus }));
}
