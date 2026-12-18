export const CharacterStatus = {
  Draft: 'DRAFT' as CharacterStatus,
  Active: 'ACTIVE' as CharacterStatus,
  Dead: 'DEAD' as CharacterStatus,
  Retired: 'RETIRED' as CharacterStatus,
};
export type CharacterStatus = 'DRAFT' | 'ACTIVE' | 'DEAD' | 'RETIRED';

export const settableCharacterStatuses = [CharacterStatus.Active, CharacterStatus.Dead, CharacterStatus.Retired];

export function isFormerCharacter(status: string): boolean {
  return status === CharacterStatus.Dead || status === CharacterStatus.Retired;
}
