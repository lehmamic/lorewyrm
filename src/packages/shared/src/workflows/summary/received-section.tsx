import { Trans, useLingui } from '@lingui/react/macro';
import { Fragment, useId } from 'react';

import { DescriptionDetails, DescriptionItem, DescriptionTerm, Heading, HeadingSize } from '@lorewyrm/design-system';
import type { FindEntry, PluginPack } from '@lorewyrm/plugin-api';

import { EntryName } from '../../links/entry-name';
import type { StartingMoney } from '../equipment-blocks';
import { StartingMoneyLines } from '../starting-money';
import type { ReceivedGroup, ReceivedItem } from './received';
import { ReceivedList, ReceivedOrigin } from './received-section.styled';
import { SummaryLines, SummarySection } from './step-summary.styled';

type ReceivedSectionProps = {
  groups: readonly ReceivedGroup[];
  money: readonly StartingMoney[];
  pack: PluginPack;
  find: FindEntry;
};

function Item({ item: { entryId, name, quantity, origins } }: { item: ReceivedItem }) {
  const givers = origins.flatMap(({ entryId: giver, from, detail }) => (giver ? [{ id: giver, from, detail }] : []));
  const others = origins.filter((origin) => !origin.entryId).map(({ from }) => from);
  const names = givers.map((giver, position) => (
    <Fragment key={giver.id}>
      {position > 0 && ', '}
      <EntryName entryId={giver.id}>{giver.from}</EntryName>
      {giver.detail && ` (${giver.detail})`}
    </Fragment>
  ));

  return (
    <li>
      {entryId ? <EntryName entryId={entryId}>{name}</EntryName> : name}
      {quantity > 1 && ` ×${quantity}`}
      {origins.length > 0 && (
        <ReceivedOrigin>
          {' '}
          {givers.length > 0 && <Trans>from {names}</Trans>}
          {givers.length > 0 && others.length > 0 && ' · '}
          {others.join(' · ')}
        </ReceivedOrigin>
      )}
    </li>
  );
}

export function ReceivedSection({ groups, money, pack, find }: ReceivedSectionProps) {
  const { t } = useLingui();
  const headingId = useId();

  if (groups.length === 0 && money.length === 0) {
    return null;
  }
  return (
    <SummarySection aria-labelledby={headingId}>
      <Heading level={3} size={HeadingSize.Small} id={headingId}>
        {t`What you receive`}
      </Heading>
      <StartingMoneyLines money={money} pack={pack} find={find} />
      {groups.length > 0 && (
        <SummaryLines>
          {groups.map(({ id, label, fieldLabel, items }) => (
            <DescriptionItem key={id}>
              <DescriptionTerm>{label ?? fieldLabel}</DescriptionTerm>
              <DescriptionDetails>
                <ReceivedList>
                  {items.map((item) => (
                    <Item key={item.id} item={item} />
                  ))}
                </ReceivedList>
              </DescriptionDetails>
            </DescriptionItem>
          ))}
        </SummaryLines>
      )}
    </SummarySection>
  );
}
