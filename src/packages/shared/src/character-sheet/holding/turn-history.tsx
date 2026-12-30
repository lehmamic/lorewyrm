import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useState } from 'react';

import { Button, ButtonVariant, ControlSize, Text, TextColor, TextElement, TextSize } from '@lorewyrm/design-system';
import type { TurnOrder, TurnResult } from '@lorewyrm/plugin-api';

import { EntryName } from '../../links/entry-name';
import { WorkHead, WorkName } from '../crafting/crafting.styled';
import { ButtonRow, Muted, TurnEntry, TurnLines, TurnList } from './holding.styled';
import type { TakenTurn } from './holding-state';
import type { HoldingTexts } from './use-holding-texts';

const shownTurns = 5;

type TurnHistoryProps = {
  label: string;
  turns: readonly TakenTurn[];
  texts: HoldingTexts;
  // Stands beside the event of the latest turn.
  eventAction?: ReactNode;
};

export function TurnHistory({ label, turns, texts, eventAction }: TurnHistoryProps) {
  const { t } = useLingui();
  const [showsAll, setShowsAll] = useState(false);
  const count = turns.length;

  if (count === 0) {
    return (
      <Text size={TextSize.Small} color={TextColor.Muted}>
        {t`No turn was taken yet.`}
      </Text>
    );
  }
  return (
    <>
      <TurnList aria-label={label}>
        {(showsAll ? turns : turns.slice(0, shownTurns)).map((taken, index) => (
          <Turn key={taken.number} taken={taken} texts={texts} eventAction={index === 0 ? eventAction : null} />
        ))}
      </TurnList>
      {count > shownTurns && !showsAll && (
        <ButtonRow>
          <Button variant={ButtonVariant.Ghost} size={ControlSize.Small} onClick={() => setShowsAll(true)}>
            {t`Show all ${count} turns`}
          </Button>
        </ButtonRow>
      )}
    </>
  );
}

type TurnProps = { taken: TakenTurn; texts: HoldingTexts; eventAction: ReactNode };

function Turn({ taken: { number, turn }, texts, eventAction }: TurnProps) {
  const { t } = useLingui();
  const { orders = [], built = [], event } = turn;

  return (
    <TurnEntry>
      <WorkHead>
        <WorkName>{t`Turn ${number}`}</WorkName>
        <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted} numeric>
          {texts.days(turn.days)}
        </Text>
      </WorkHead>
      <TurnLines>
        {orders.map((order, index) => (
          <li key={index}>
            <EntryName entryId={order.entry}>{texts.entryName(order.entry)}</EntryName>
            {': '}
            <OrderLine order={order} texts={texts} />
          </li>
        ))}
        {built.map((one, index) => (
          <li key={`built-${index}`}>{t`${texts.facility(one)} is finished`}</li>
        ))}
        {orders.length + built.length === 0 && <li>{t`No order was given.`}</li>}
        {event && (
          <li>
            {t`Event`}
            {': '}
            <Results results={event.results} texts={texts} />
          </li>
        )}
      </TurnLines>
      {eventAction}
    </TurnEntry>
  );
}

function OrderLine({ order: { name, left, cost, results = [] }, texts }: { order: TurnOrder; texts: HoldingTexts }) {
  const { t } = useLingui();
  const paid = cost && cost.amount > 0 && texts.price(cost);

  return (
    <>
      {texts.text(name)}
      {paid && <Muted> · {t`Paid ${paid}`}</Muted>}
      {left > 0 && <Muted> · {texts.daysLeft(left)}</Muted>}
      {results.length > 0 && (
        <>
          {' → '}
          <Results results={results} texts={texts} />
        </>
      )}
    </>
  );
}

function Results({ results, texts }: { results: readonly TurnResult[]; texts: HoldingTexts }) {
  const { t } = useLingui();

  return results.length === 0
    ? t`Nothing`
    : results.map((result, index) => (
        <span key={index}>
          {index > 0 && ', '}
          {'entry' in result ? (
            <>
              {`${result.count} × `}
              <EntryName entryId={result.entry}>{texts.entryName(result.entry)}</EntryName>
            </>
          ) : (
            texts.result(result)
          )}
        </span>
      ));
}
