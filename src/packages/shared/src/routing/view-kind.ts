export const ViewKind = {
  App: 'app' as ViewKind,
  Campaign: 'campaign' as ViewKind,
  World: 'world' as ViewKind,
  Session: 'session' as ViewKind,
  Article: 'article' as ViewKind,
  Encounter: 'encounter' as ViewKind,
  Character: 'character' as ViewKind,
  Statblock: 'statblock' as ViewKind,
  CompendiumEntry: 'compendium-entry' as ViewKind,
  Book: 'book' as ViewKind,
};
export type ViewKind =
  | 'app'
  | 'campaign'
  | 'world'
  | 'session'
  | 'article'
  | 'encounter'
  | 'character'
  | 'statblock'
  | 'compendium-entry'
  | 'book';
