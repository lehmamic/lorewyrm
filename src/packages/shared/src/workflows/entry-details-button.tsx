import { useLingui } from '@lingui/react/macro';
import { Info } from 'lucide-react';

import { type CompendiumPeek, useCompendiumPeek } from '../compendium/compendium-peek-context';
import { EntryHoverCard } from '../links/entry-hover-card';
import { useEntryTarget } from '../links/entry-name';
import { DetailsButton } from './entry-details-button.styled';

type EntryDetailsButtonProps = { entryId: string; name: string };

function ExplainedDetailsButton({ entryId, name, peek }: EntryDetailsButtonProps & { peek: CompendiumPeek }) {
  const { t } = useLingui();
  const target = useEntryTarget(entryId, name);

  return (
    <EntryHoverCard target={target} campaignId={peek.campaignId}>
      <DetailsButton
        label={t`Details of ${name}`}
        icon={<Info aria-hidden />}
        tooltip={false}
        onClick={() => peek.open(entryId)}
      />
    </EntryHoverCard>
  );
}

export function EntryDetailsButton(props: EntryDetailsButtonProps) {
  const peek = useCompendiumPeek();

  return peek ? <ExplainedDetailsButton {...props} peek={peek} /> : null;
}
