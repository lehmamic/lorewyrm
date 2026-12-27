import { type ReactNode, useCallback, useSyncExternalStore } from 'react';

import { type CompendiumPeek, useCompendiumPeek } from '../compendium/compendium-peek-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useLocalize } from '../rule-engine/use-localize';
import { EntryHoverCard } from './entry-hover-card';
import { EntryNameButton } from './entry-name.styled';
import { useLinkIndex } from './link-index-context';
import { LinkKind } from './link-kind';
import type { LinkTarget } from './link-target';

export type EntryNameProps = {
  entryId: string;
  children: ReactNode;
  as?: 'details' | 'label';
  isInText?: boolean;
  name?: string;
};

export function useEntryTarget(entryId: string, children: ReactNode): LinkTarget {
  const ruleEntries = useRuleEntries();
  const localize = useLocalize();
  const subscribe = useCallback(
    (listener: () => void) => ruleEntries?.subscribe(listener) ?? (() => undefined),
    [ruleEntries],
  );
  const entry = useSyncExternalStore(subscribe, () => ruleEntries?.find(entryId)?.entry ?? null);
  const listed = useLinkIndex()?.find({ kind: LinkKind.Compendium, id: entryId });

  return {
    kind: LinkKind.Compendium,
    id: entryId,
    name: entry ? localize(entry.name) : (listed?.name ?? (typeof children === 'string' ? children : '')),
    aliases: [],
    category: entry?.type ?? listed?.category ?? entryId.split(':')[1] ?? null,
    isCampaignArticle: false,
  };
}

type ExplainedNameProps = Required<Omit<EntryNameProps, 'name'>> &
  Pick<EntryNameProps, 'name'> & { peek: CompendiumPeek };

function ExplainedName({ entryId, children, as, isInText, name, peek }: ExplainedNameProps) {
  const target = useEntryTarget(entryId, name ?? children);

  return (
    <EntryHoverCard target={target} campaignId={peek.campaignId}>
      {as === 'label' ? (
        <span>{children}</span>
      ) : (
        <EntryNameButton type="button" $isInText={isInText} onClick={() => peek.open(entryId)}>
          {children}
        </EntryNameButton>
      )}
    </EntryHoverCard>
  );
}

export function EntryName({ entryId, children, as = 'details', isInText = false, name }: EntryNameProps) {
  const peek = useCompendiumPeek();

  if (!peek) {
    return <>{children}</>;
  }
  return (
    <ExplainedName entryId={entryId} as={as} isInText={isInText} name={name} peek={peek}>
      {children}
    </ExplainedName>
  );
}
