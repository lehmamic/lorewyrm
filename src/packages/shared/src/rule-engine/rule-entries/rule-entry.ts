import type { Entry } from '@dm-tool/system-api';

export type RuleEntryImage = { id: string | null; campaignId: string | null; url: string | null; alt: string };

export type RuleEntry = {
  entry: Entry;
  isOpen: boolean;
  isInCompendium: boolean;
  image?: RuleEntryImage;
};
