import { useLingui } from '@lingui/react/macro';
import { CircleAlert, CircleCheck, Plus, Replace } from 'lucide-react';
import { useId, useState } from 'react';

import {
  Combobox,
  DescriptionList,
  DescriptionListLayout,
  Field,
  SegmentedControl,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';
import { type FacilitySize, type Holding, type HoldingTerms, payment, type PluginPack } from '@lorewyrm/plugin-api';

import { useMeasures } from '../../measures/use-measures';
import { useLocalize } from '../../rule-engine/use-localize';
import { RecipeResult, Verdict } from '../crafting/crafting.styled';
import { priceOfWorth, purseOf } from '../purse-patches';
import { Fact, missingLineIds, type RequirementLine, RequirementLines } from '../requirement-lines';
import type { ItemsContent } from '../sheet-content';
import { useEntryOptions } from '../widgets/use-entry-options';
import { facilityLocks } from './facility-checks';
import { HoldingDialog } from './holding-dialog';
import { addFacility } from './holding-patches';
import { facilitiesOf } from './holding-state';
import { useChange } from './use-change';
import type { HoldingTexts } from './use-holding-texts';

type FacilityDialogProps = {
  pack: PluginPack;
  holding: Holding;
  terms: HoldingTerms;
  content: ItemsContent;
  texts: HoldingTexts;
  // The facility that the new one takes the place of.
  replaces: string | null;
  onClose: () => void;
  onReturnFocus: () => void;
};

export function FacilityDialog(props: FacilityDialogProps) {
  const { pack, holding, terms, content: current, texts, replaces, onClose, onReturnFocus } = props;
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const lineId = useId();
  const [entryId, setEntryId] = useState<string | null>(null);
  const [sizeId, setSizeId] = useState<string | null>(null);
  const { content, isSaving, isFrozen, run } = useChange(current, onClose);
  const offered = useEntryOptions(pack, holding.facilities, localize);

  const held = facilitiesOf(content.character.play);
  const replaced = replaces === null ? undefined : held[replaces];
  const others = Object.fromEntries(Object.entries(held).filter(([id]) => id !== replaces));
  const options = offered.options
    .filter(({ value }) => (terms.facilities[value]?.sizes.length ?? 0) > 0)
    .map((option) => {
      const [lock] = facilityLocks(terms, others, option.value);
      const reason = lock && texts.lock(lock);
      return {
        ...option,
        label: measures.text(option.label),
        description: reason ? t`Locked: ${reason}` : option.description,
      };
    });

  const facility = entryId === null ? undefined : terms.facilities[entryId];
  const size = facility?.sizes.find(({ id }) => id === sizeId) ?? facility?.sizes[0];
  const name = entryId === null ? '' : texts.entryName(entryId);
  const purse = purseOf(holding, content);
  const lines =
    entryId !== null && facility && size
      ? [
          ...(facility.requirements ?? [])
            .filter(({ met }) => met)
            .map(({ text }) => ({ text: measures.text(text), met: true })),
          ...facilityLocks(terms, others, entryId).map((lock) => ({ text: texts.lock(lock), met: false })),
          ...missingMoney(holding, purse, size.cost, texts),
        ]
      : [];
  const isPossible = lines.every(({ met }) => met);
  const formerName = replaced && texts.facility(replaced);

  return (
    <HoldingDialog
      title={formerName ? t`Replace ${formerName}` : t`Add a facility`}
      description={
        formerName
          ? t`The new facility takes its place. The cost is paid from your money.`
          : t`The cost is paid from your money.`
      }
      action={{
        label: formerName ? t`Replace` : t`Add`,
        icon: formerName ? <Replace aria-hidden /> : <Plus aria-hidden />,
        isLoading: isSaving,
        describedBy: missingLineIds(lines, lineId),
        run:
          entryId !== null && size && isPossible && !isFrozen
            ? () => run(t`${name} added`, addFacility(holding, content, { entry: entryId, size, replaces }))
            : null,
      }}
      onClose={onClose}
      onReturnFocus={onReturnFocus}
    >
      <Field label={t`Facility`}>
        <Combobox
          options={options}
          isDescriptionBelow
          keepsOrder={offered.keepsOrder}
          value={entryId}
          onValueChange={(next) => {
            setEntryId(next);
            setSizeId(null);
          }}
          placeholder={t`Choose a facility`}
          searchPlaceholder={t`Search facilities`}
          emptyText={t`No facility found`}
        />
      </Field>
      <div role="status">
        {size && (
          <Verdict $isPossible={isPossible}>
            {isPossible ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}
            {isPossible ? t`You can add this.` : t`Something is missing.`}
          </Verdict>
        )}
      </div>
      {facility && size && (
        <RecipeResult>
          <RequirementLines lines={lines} idPrefix={lineId} />
          {facility.sizes.length > 1 && (
            <SegmentedControl
              aria-label={t`Size`}
              options={facility.sizes.map(({ id, name: sizeName }) => ({ value: id, label: texts.text(sizeName) }))}
              value={size.id}
              onValueChange={setSizeId}
            />
          )}
          <DescriptionList layout={DescriptionListLayout.Inline}>
            {facility.sizes.length === 1 && <Fact term={t`Size`} value={texts.text(size.name)} />}
            <CostFacts size={size} purse={purse} texts={texts} />
          </DescriptionList>
          {terms.note && (
            <Text size={TextSize.Small} color={TextColor.Muted}>
              {measures.text(terms.note)}
            </Text>
          )}
        </RecipeResult>
      )}
    </HoldingDialog>
  );
}

type Purse = ReturnType<typeof purseOf>;

export function missingMoney(
  { currencies }: Holding,
  purse: Purse,
  cost: FacilitySize['cost'],
  texts: HoldingTexts,
): RequirementLine[] {
  const paid = payment(purse, cost);
  return paid?.kind === 'missing'
    ? [{ text: texts.missing(priceOfWorth(currencies, paid.missing, cost.currency)), met: false }]
    : [];
}

type CostFactsProps = { size: Pick<FacilitySize, 'cost' | 'days'>; purse: Purse; texts: HoldingTexts };

export function CostFacts({ size, purse, texts }: CostFactsProps) {
  const { t } = useLingui();

  return (
    <>
      <Fact term={t`Cost`} value={texts.price(size.cost)} />
      <Fact term={t`In your purse`} value={texts.purse(purse)} />
      <Fact term={t`Construction`} value={texts.building(size.days)} />
    </>
  );
}
