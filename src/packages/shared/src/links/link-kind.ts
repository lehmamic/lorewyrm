export const LinkKind = {
  Article: 'article' as LinkKind,
  Character: 'character' as LinkKind,
  Statblock: 'statblock' as LinkKind,
  Compendium: 'compendium' as LinkKind,
};
export type LinkKind = 'article' | 'character' | 'statblock' | 'compendium';

export const linkKinds: readonly LinkKind[] = [
  LinkKind.Article,
  LinkKind.Character,
  LinkKind.Statblock,
  LinkKind.Compendium,
];
