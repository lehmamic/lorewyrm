import { Skull, UserRound } from 'lucide-react';

import { ArticleCategoryIcon } from '../articles/article-category-icon';
import { EntryTypeIcon } from '../compendium/entry-type-icon';
import { LinkKind } from './link-kind';
import type { LinkTarget } from './link-target';

export function TargetIcon({ target: { kind, category, typeDefinition } }: { target: LinkTarget }) {
  switch (kind) {
    case LinkKind.Character:
      return <UserRound aria-hidden />;
    case LinkKind.Statblock:
      return <Skull aria-hidden />;
    case LinkKind.Compendium:
      return <EntryTypeIcon type={category ?? ''} definition={typeDefinition ?? null} />;
    default:
      return <ArticleCategoryIcon category={category ?? ''} />;
  }
}
