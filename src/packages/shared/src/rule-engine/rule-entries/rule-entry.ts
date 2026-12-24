import type { Entry } from '@lorewyrm/plugin-api';

export type RuleEntryImage = { id: string | null; campaignId: string | null; url: string | null; alt: string };

export type ReplacedEntry = { readonly from: string; readonly to: string };

export type RuleEntry = {
  entry: Entry;
  isOpen: boolean;
  isInCompendium: boolean;
  replacedIds?: readonly string[];
  image?: RuleEntryImage;
};
