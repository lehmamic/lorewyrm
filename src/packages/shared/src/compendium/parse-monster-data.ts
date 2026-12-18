import { isJsonObject, type JsonObject, parseJson } from './parse-json';

export type MonsterAbility = {
  key: string;
  label?: string;
  score: number;
  modifier: number | null;
  save: number | null;
};

export type MonsterData = {
  armorClass: number | null;
  hitPoints: number | null;
  hitDice: string | null;
  initiative: number | null;
  challengeRating: string | null;
  experience: number | null;
  abilities: MonsterAbility[];
};

const fractions: Record<number, string> = { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' };

function numberOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function challengeRatingOf(value: unknown): string | null {
  if (typeof value === 'string' && value !== '') {
    return value;
  }

  const number = numberOf(value);
  return number === null ? null : (fractions[number] ?? String(number));
}

function abilitiesOf(value: unknown): MonsterAbility[] {
  if (!isJsonObject(value)) {
    return [];
  }

  return Object.entries(value).flatMap(([key, ability]) => {
    const details: JsonObject = isJsonObject(ability) ? ability : { score: ability };
    const score = numberOf(details.score);

    return score === null ? [] : [{ key, score, modifier: numberOf(details.mod), save: numberOf(details.save) }];
  });
}

export function parseMonsterData(json: string | null | undefined): MonsterData | null {
  const data = parseJson(json);

  if (!isJsonObject(data)) {
    return null;
  }

  const monster: MonsterData = {
    armorClass: numberOf(data.ac),
    hitPoints: numberOf(data.hp),
    hitDice: typeof data.hpDice === 'string' ? data.hpDice : null,
    initiative: numberOf(data.initiative),
    challengeRating: challengeRatingOf(data.cr),
    experience: numberOf(data.xp),
    abilities: abilitiesOf(data.abilities),
  };
  const hasValues =
    monster.abilities.length > 0 ||
    monster.armorClass !== null ||
    monster.hitPoints !== null ||
    monster.challengeRating !== null;

  return hasValues ? monster : null;
}
