import { Trans, useLingui } from '@lingui/react/macro';
import { Fragment, useId } from 'react';

import { DescriptionDetails, DescriptionItem, DescriptionTerm, Heading, HeadingSize } from '@lorewyrm/design-system';
import type { FindEntry } from '@lorewyrm/plugin-api';

import { EntryName } from '../../links/entry-name';
import { useLocalize } from '../../rule-engine/use-localize';
import type { StartingMoney } from '../equipment-blocks';
import { StartingMoneyLines } from '../starting-money';
import type { ReceivedGroup, ReceivedItem } from './received';
import { ReceivedList, ReceivedOrigin } from './received-section.styled';
import { SummaryLines, SummarySection } from './step-summary.styled';

type ReceivedSectionProps = {
  groups: readonly ReceivedGroup[];
  money: readonly StartingMoney[];
  find: FindEntry;
};

function Item({ item: { entryId, name, quantity, originIds }, find }: { item: ReceivedItem; find: FindEntry }) {
  const localize = useLocalize();
  const sources = originIds.flatMap((id) => {
    const entry = find(id);
    return entry ? [{ id, name: localize(entry.name) }] : [];
  });
  const origins = sources.map((source, position) => (
    <Fragment key={source.id}>
      {position > 0 && ', '}
      <EntryName entryId={source.id}>{source.name}</EntryName>
    </Fragment>
  ));

  return (
    <li>
      {entryId ? <EntryName entryId={entryId}>{name}</EntryName> : name}
      {quantity > 1 && ` ×${quantity}`}
      {sources.length > 0 && (
        <ReceivedOrigin>
          {' '}
          <Trans>from {origins}</Trans>
        </ReceivedOrigin>
      )}
    </li>
  );
}

export function ReceivedSection({ groups, money, find }: ReceivedSectionProps) {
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
      <StartingMoneyLines money={money} find={find} />
      {groups.length > 0 && (
        <SummaryLines>
          {groups.map(({ id, label, fieldLabel, items }) => (
            <DescriptionItem key={id}>
              <DescriptionTerm>{label ?? fieldLabel}</DescriptionTerm>
              <DescriptionDetails>
                <ReceivedList>
                  {items.map((item) => (
                    <Item key={item.id} item={item} find={find} />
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
