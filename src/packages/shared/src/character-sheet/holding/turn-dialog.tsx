import { useLingui } from '@lingui/react/macro';
import { CalendarCheck } from 'lucide-react';
import { useId, useState } from 'react';

import {
  Alert,
  Button,
  Combobox,
  type ComboboxOption,
  DescriptionList,
  DescriptionListLayout,
  Field,
  Text,
  TextColor,
  TextSize,
  Tone,
} from '@lorewyrm/design-system';
import type { CharacterPlay, FacilityOrder, HeldFacility, Holding, HoldingTerms } from '@lorewyrm/plugin-api';

import { useMeasures } from '../../measures/use-measures';
import { LoadStatus } from '../../rule-engine/rule-entries/load-status';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { priceOfWorth, purseOf } from '../purse-patches';
import { Fact, missingLineIds, RequirementLines } from '../requirement-lines';
import type { ItemsContent } from '../sheet-content';
import { OrderFields } from './holding.styled';
import { HoldingDialog } from './holding-dialog';
import { type OrderChoice, type OrderChoices, startedOrders, takeTurn, turnCosts } from './holding-patches';
import { facilitiesOf, isUnderConstruction, nextTurn } from './holding-state';
import { useChange } from './use-change';
import type { HoldingTexts } from './use-holding-texts';

type TurnDialogProps = {
  holding: Holding;
  terms: HoldingTerms;
  content: ItemsContent;
  texts: HoldingTexts;
  onClose: () => void;
  onReturnFocus: () => void;
};

const keepValue = '_keep';
const noneValue = '_none';

// What an order can yield has to be known before its items go into the inventory.
function yieldedEntries({ facilities }: HoldingTerms, play: CharacterPlay | undefined): string[] {
  const orders = Object.values(facilitiesOf(play)).flatMap(({ entry, order }) => [
    ...(order ? [order] : []),
    ...(facilities[entry]?.orders ?? []),
  ]);
  const yields = orders.flatMap(({ yields: ofOrder = [] }) => ofOrder);
  return [...new Set(yields.flatMap((one) => ('entry' in one ? [one.entry] : [])))];
}

export function TurnDialog({ holding, terms, content: current, texts, onClose, onReturnFocus }: TurnDialogProps) {
  const { t } = useLingui();
  const lineId = useId();
  const entries = useRuleEntries();
  const [choices, setChoices] = useState<OrderChoices>({});
  const { content, isSaving, isFrozen, run } = useChange(current, onClose);
  const { play } = content.character;
  const [attempt, setAttempt] = useState(0);
  const yielded = useLoadRuleEntries(yieldedEntries(terms, play), attempt);
  const number = nextTurn(play);
  const facilities = Object.entries(facilitiesOf(play));
  const usable = facilities.filter(([, facility]) => !isUnderConstruction(facility));
  const building = facilities.flatMap(([, facility]) => (facility.build ? [{ ...facility, ...facility.build }] : []));

  const costs = turnCosts(holding, content, startedOrders(choices));
  const [first] = startedOrders(choices).flatMap(({ cost }) => cost ?? []);
  const lines =
    first && costs && costs.missing > 0
      ? [{ text: texts.missing(priceOfWorth(holding.currencies, costs.missing, first.currency)), met: false }]
      : [];
  const paid = startedOrders(choices).flatMap(({ cost }) => (cost && cost.amount > 0 ? [texts.price(cost)] : []));

  const isLocked = (id: string) => entries?.find(id)?.isOpen === false || !content.find(id);
  const take = () => {
    const nameOfLocked = (id: string) =>
      isLocked(id) ? (content.find(id)?.name ?? { en: texts.entryName(id) }) : null;
    run(t`Turn ${number} taken`, takeTurn(holding, content, { turnDays: terms.turnDays, choices, nameOfLocked }));
  };

  return (
    <HoldingDialog
      title={t`Take turn ${number}`}
      description={t`Give every facility an order. A turn lasts ${texts.days(terms.turnDays)}.`}
      action={{
        label: t`Take the turn`,
        icon: <CalendarCheck aria-hidden />,
        isLoading: isSaving || yielded === LoadStatus.Loading,
        describedBy: missingLineIds(lines, lineId),
        run: lines.length === 0 && costs && !isFrozen && yielded === LoadStatus.Ready ? take : null,
      }}
      onClose={onClose}
      onReturnFocus={onReturnFocus}
    >
      {yielded === LoadStatus.Failed && (
        <Alert
          tone={Tone.Danger}
          title={t`Some entries could not be loaded`}
          description={t`Check your connection and try again.`}
          action={<Button onClick={() => setAttempt((former) => former + 1)}>{t`Try again`}</Button>}
        />
      )}
      {usable.length === 0 && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`No facility can take an order yet.`}
        </Text>
      )}
      <OrderFields>
        {usable.map(([id, facility]) => (
          <OrderField
            key={id}
            facility={facility}
            orders={terms.facilities[facility.entry]?.orders ?? []}
            sizeNames={(sizes) =>
              (terms.facilities[facility.entry]?.sizes ?? [])
                .filter((size) => sizes.includes(size.id))
                .map(({ name }) => texts.text(name))
                .join(', ')
            }
            choice={choices[id]}
            onChange={(choice) => setChoices((former) => ({ ...former, [id]: choice }))}
            texts={texts}
          />
        ))}
      </OrderFields>
      <RequirementLines lines={lines} idPrefix={lineId} />
      <DescriptionList layout={DescriptionListLayout.Inline}>
        {building.map(({ entry, size, days, done }, index) => {
          const name = texts.facility({ entry, size });
          return (
            <Fact
              key={index}
              term={name}
              value={
                done + terms.turnDays >= days
                  ? t`Will be finished`
                  : t`Under construction, then ${texts.progress(done + terms.turnDays, days)}`
              }
            />
          );
        })}
        {paid.length > 0 && <Fact term={t`Cost`} value={paid.join(' + ')} />}
        <Fact term={t`In your purse`} value={texts.purse(purseOf(holding, content))} />
      </DescriptionList>
    </HoldingDialog>
  );
}

type OrderFieldProps = {
  facility: HeldFacility;
  orders: readonly FacilityOrder[];
  sizeNames: (sizes: readonly string[]) => string;
  choice: OrderChoice | undefined;
  onChange: (choice: OrderChoice) => void;
  texts: HoldingTexts;
};

function OrderField({ facility, orders, sizeNames, choice, onChange, texts }: OrderFieldProps) {
  const { t } = useLingui();
  const measures = useMeasures();
  const running = facility.order;

  const reasonAgainst = ({ sizes, requirements = [] }: FacilityOrder) => {
    if (sizes && !sizes.includes(facility.size.id)) {
      const names = sizeNames(sizes);
      return t`Only in the size ${names}`;
    }
    const missing = requirements.find(({ met }) => !met);
    return missing && measures.text(missing.text);
  };
  const factsOf = ({ days, cost, description }: FacilityOrder) =>
    [texts.days(days), cost && cost.amount > 0 && texts.price(cost), description && measures.text(description)]
      .filter(Boolean)
      .join(' · ');

  const options: ComboboxOption[] = [
    ...(running
      ? [
          {
            value: keepValue,
            label: t`Go on: ${texts.text(running.name)}`,
            description: texts.progress(running.done, running.days),
          },
        ]
      : []),
    {
      value: noneValue,
      label: running ? t`Stop the running order` : t`No order`,
      description: running ? t`What was paid is lost.` : undefined,
    },
    ...orders.map((order) => {
      const reason = reasonAgainst(order);
      return {
        value: order.id,
        label: texts.text(order.name),
        description: reason ? t`Locked: ${reason}` : factsOf(order),
        disabled: reason !== undefined,
      };
    }),
  ];
  const value =
    choice?.kind === 'start' ? choice.order.id : choice?.kind === 'none' || !running ? noneValue : keepValue;

  return (
    <Field label={texts.facility(facility)}>
      <Combobox
        options={options}
        isDescriptionBelow
        keepsOrder
        value={value}
        onValueChange={(next) => {
          const order = orders.find(({ id }) => id === next);
          onChange(order ? { kind: 'start', order } : { kind: next === keepValue ? 'keep' : 'none' });
        }}
        placeholder={t`Choose an order`}
        searchPlaceholder={t`Search orders`}
        emptyText={t`No order found`}
      />
    </Field>
  );
}
