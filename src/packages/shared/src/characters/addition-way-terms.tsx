import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import {
  DescriptionList,
  DescriptionListLayout,
  Field,
  NumberInput,
  RadioGroup,
  RadioGroupItem,
} from '@lorewyrm/design-system';
import {
  type AdditionKind,
  additionOutcome,
  type AdditionWay,
  type CharacterDraft,
  craftingPurse,
  type DerivedStats,
  payment,
} from '@lorewyrm/plugin-api';

import { useCraftingTexts } from '../character-sheet/crafting/use-crafting-texts';
import { heldIn, priceOfWorth } from '../character-sheet/purse-patches';
import { Fact, RequirementLines } from '../character-sheet/requirement-lines';
import { useLocale } from '../i18n/locale-provider';
import { useMeasures } from '../measures/use-measures';
import { WayTermsPanel } from './add-entry-dialog.styled';

// The bound of a roll target in the plugin API
const rollLimit = 1000;

export type WayContext = {
  kind: AdditionKind;
  character: CharacterDraft;
  stats: DerivedStats;
  nameOf: (entryId: string) => string;
};

export type ChosenWay = {
  way: AdditionWay;
  rollTotal: number | null;
  purse: string;
  item: string | null;
  missing: string | null;
  // What is lost when the roll fails, as texts; null without a roll
  lostOnFailure: string[] | null;
  canConfirm: boolean;
};

export function useChosenWay(
  { kind, character, stats, nameOf }: WayContext,
  way: AdditionWay | null,
  rollTotal: number | null,
): ChosenWay | null {
  const { t } = useLingui();
  const texts = useCraftingTexts(kind.currencies ?? []);
  if (!way) {
    return null;
  }
  const purse = craftingPurse({ currencies: kind.currencies ?? [] }, heldIn(character.play, stats));
  const paid = way.cost ? payment(purse, way.cost) : null;
  const missing =
    way.cost && paid?.kind !== 'paid'
      ? texts.missing(paid ? priceOfWorth(kind.currencies ?? [], paid.missing, way.cost.currency) : way.cost)
      : null;
  const item = way.consumes ? character.play?.inventory?.[way.consumes] : undefined;
  const itemName = item ? ('entry' in item ? nameOf(item.entry) : item.name) : (way.consumes ?? '');
  const held = item && 'holds' in item && item.holds ? nameOf(item.holds) : null;
  const lostOnFailure = way.roll
    ? additionOutcome(way, undefined).takes.map((part) =>
        part === 'cost' && way.cost ? texts.price(way.cost) : itemName,
      )
    : null;
  return {
    way,
    rollTotal,
    purse: texts.purse(purse),
    item: way.consumes ? (held ? t`${itemName} with ${held}` : itemName) : null,
    missing,
    lostOnFailure,
    canConfirm: missing === null && (!way.roll || rollTotal !== null),
  };
}

type WayTermsProps = {
  currencies: NonNullable<AdditionKind['currencies']>;
  ways: readonly AdditionWay[];
  chosen: ChosenWay;
  onWayChange: (wayId: string) => void;
  onRollTotalChange: (total: number | null) => void;
};

export function WayTerms({ currencies, ways, chosen, onWayChange, onRollTotalChange }: WayTermsProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const measures = useMeasures();
  const texts = useCraftingTexts(currencies);
  const missingId = useId();
  const { way } = chosen;
  const check = way.roll && measures.text(way.roll.label);
  const target = way.roll?.target;
  const lost = chosen.lostOnFailure?.join(', ');
  const lines = chosen.missing ? [{ text: chosen.missing, met: false }] : [];

  return (
    <WayTermsPanel aria-label={t`Terms`} role="group">
      {ways.length > 1 && (
        <RadioGroup aria-label={t`Way`} value={way.id} onValueChange={onWayChange}>
          {ways.map(({ id, label }) => (
            <RadioGroupItem key={id} value={id} label={measures.text(label)} />
          ))}
        </RadioGroup>
      )}
      <RequirementLines lines={lines} idPrefix={missingId} />
      <DescriptionList layout={DescriptionListLayout.Inline}>
        {ways.length === 1 && <Fact term={t`Way`} value={measures.text(way.label)} />}
        {way.cost && <Fact term={t`Cost`} value={texts.price(way.cost)} />}
        {way.cost && <Fact term={t`In your purse`} value={chosen.purse} />}
        {way.days !== undefined && (
          <Fact term={t({ message: 'Time', context: 'duration of learning' })} value={texts.days(way.days)} />
        )}
        {chosen.item && <Fact term={t`Uses up`} value={chosen.item} />}
        {way.roll && <Fact term={t`Roll`} value={t`${check}, at least ${target}`} />}
        {way.roll && (
          <Fact
            term={t`If the roll fails`}
            value={lost ? t`Not added, ${lost} is lost` : t`Not added, nothing is lost`}
          />
        )}
      </DescriptionList>
      {way.roll && (
        <Field label={t`Roll total`} description={t`Succeeds at ${target} or more.`} required>
          <NumberInput
            value={chosen.rollTotal}
            onValueChange={(total) => onRollTotalChange(total !== null && Number.isInteger(total) ? total : null)}
            min={-rollLimit}
            max={rollLimit}
            step={1}
            commitsWhileTyping
            decrementLabel={t`Lower the roll total`}
            incrementLabel={t`Raise the roll total`}
            locale={locale}
          />
        </Field>
      )}
    </WayTermsPanel>
  );
}
