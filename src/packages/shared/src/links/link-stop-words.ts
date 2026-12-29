const linkStopWords: Record<string, ReadonlySet<string>> = {
  de: new Set(['Licht', 'Hilfe', 'Wache', 'Ritter', 'Adliger', 'Gift', 'Aktion', 'Ziel', 'Stadt', 'Kult', 'Ruine']),
  en: new Set(['Light', 'Aid', 'Guard', 'Knight', 'Noble', 'Poison', 'Action', 'Target']),
};

// Common words of a language that a name of another language happens to equal, also with an ending: "Mage" and "Magen".
const falseFriends: Record<string, ReadonlySet<string>> = {
  de: new Set(['Bell', 'Bless', 'Blink', 'Bulette', 'Club', 'Drum', 'Flute', 'Lock', 'Mage', 'Maul', 'Pole', 'Sage']),
  en: new Set(['Brand', 'Hast', 'Regeneration', 'Sprung']),
};

// A name without a language stays out of the lists of all of them.
export function isLinkStopWord(word: string, nameLanguage: string | null, textLanguage: string): boolean {
  const lists = nameLanguage === null ? Object.keys(linkStopWords) : [nameLanguage, textLanguage];
  const isForeign = nameLanguage !== null && nameLanguage !== textLanguage;

  return (
    lists.some((language) => linkStopWords[language]?.has(word)) ||
    (isForeign && falseFriends[textLanguage]?.has(word) === true)
  );
}
