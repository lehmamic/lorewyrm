import { useLingui } from '@lingui/react/macro';
import { Check, CircleAlert, CircleCheck, Hammer, X } from 'lucide-react';
import { useId, useState } from 'react';

import {
  Alert,
  Button,
  ButtonVariant,
  Combobox,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionListLayout,
  DescriptionTerm,
  Dialog,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  NumberInput,
  Skeleton,
  Text,
  TextColor,
  TextSize,
  Tone,
  VisuallyHidden,
} from '@lorewyrm/design-system';
import {
  type CharacterDraft,
  type Crafting,
  type CraftingRecipe,
  daysLeft,
  payment,
  type PluginPack,
  priceWorth,
} from '@lorewyrm/plugin-api';

import { useMeasures } from '../../measures/use-measures';
import { OfferStatus } from '../../rule-engine/rule-entries/use-offered-entries';
import { useLocalize } from '../../rule-engine/use-localize';
import { useSheetPlay } from '../sheet-play';
import { useEntryOptions } from '../widgets/use-entry-options';
import {
  CraftingDialogContent,
  RecipePlaceholder,
  RecipeResult,
  Requirement,
  RequirementList,
  Verdict,
} from './crafting.styled';
import { type CraftingContent, priceOfWorth, purseOf, startWork } from './crafting-patches';
import { useMayChangeTerms } from './crafting-terms';
import { TermsFields } from './terms-fields';
import { useCraftingRecipe } from './use-crafting-recipe';
import { useCraftingTexts } from './use-crafting-texts';

type CraftItemDialogProps = {
  pack: PluginPack;
  pluginId: string;
  crafting: Crafting;
  character: CharacterDraft;
  content: CraftingContent;
  onClose: () => void;
  onReturnFocus: () => void;
};

// Unset terms are those of the recipe.
type Input = { helpers: number; amount?: number | null; days?: number | null };

const untouched: Input = { helpers: 0 };

export function CraftItemDialog({
  pack,
  pluginId,
  crafting,
  character,
  content,
  onClose,
  onReturnFocus,
}: CraftItemDialogProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const play = useSheetPlay()!;
  const mayChangeTerms = useMayChangeTerms();
  const texts = useCraftingTexts(crafting.currencies);
  const [entryId, setEntryId] = useState<string | null>(null);
  const [input, setInput] = useState(untouched);
  // Why: the purse of the moment of paying stays shown while the start is saved.
  const [paidFrom, setPaidFrom] = useState<ReturnType<typeof purseOf> | null>(null);
  const offered = useEntryOptions(pack, crafting.entries, localize);
  const asked = useCraftingRecipe(pluginId, character, entryId);
  const missingId = useId();

  const options = offered.options.map((option) => ({ ...option, label: measures.text(option.label) }));
  const name = options.find(({ value }) => value === entryId)?.label ?? entryId ?? '';
  const recipe = asked.recipe && priceWorth(crafting.currencies, asked.recipe.cost) !== null ? asked.recipe : null;
  const purse = paidFrom ?? purseOf(crafting, content);

  const chosen = () => {
    if (!recipe || entryId === null) {
      return null;
    }
    const amount = input.amount === undefined ? recipe.cost.amount : input.amount;
    const days = input.days === undefined ? recipe.days : input.days;
    const cost = { amount: amount ?? recipe.cost.amount, currency: recipe.cost.currency };
    const paid = payment(purse, cost);
    const money = paid?.kind === 'missing' ? priceOfWorth(crafting.currencies, paid.missing, cost.currency) : undefined;
    const lines = [
      ...(recipe.requirements ?? []).map(({ text, met }) => ({ text: measures.text(text), met })),
      ...(money ? [{ text: missingText(money.amount, texts.price(money)), met: false }] : []),
    ];
    const helpers = Math.min(input.helpers, recipe.helpers?.pace.length ?? 0);
    const isPossible = lines.every(({ met }) => met);
    const start = () => {
      const change = days !== null && startWork(crafting, content, { entry: entryId, recipe, helpers, cost, days });
      if (!change) {
        return;
      }
      setPaidFrom(purse);
      const { patch, undoPatch } = change;
      void play
        .changeWithUndo({ title: t`Started crafting ${name}`, patch, undoPatch })
        .then((isSaved) => (isSaved ? onClose() : setPaidFrom(null)));
    };
    const canStart = isPossible && amount !== null && days !== null && !play.isFrozen;
    return { recipe, amount, days, cost, helpers, lines, isPossible, canStart, start };
  };

  function missingText(amount: number, money: string) {
    return amount === 1 ? t`${money} is missing` : t`${money} are missing`;
  }

  const shown = chosen();
  const isLoading = entryId !== null && asked.status === OfferStatus.Loading;
  const cannot = entryId !== null && asked.status === OfferStatus.Ready && !recipe;
  const missing = (shown?.lines ?? []).flatMap(({ met }, index) => (met ? [] : [`${missingId}-${index}`]));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <CraftingDialogContent
        closeLabel={t`Close`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t`Craft an item`}</DialogTitle>
          <DialogDescription>{t`The material is paid from your money when the work starts.`}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          {offered.status === OfferStatus.Failed ? (
            <Alert
              tone={Tone.Danger}
              title={t`The options could not be loaded`}
              description={t`Check your connection and try again.`}
              action={<Button onClick={offered.retry}>{t`Try again`}</Button>}
            />
          ) : (
            <Field label={t`Item`}>
              <Combobox
                options={options}
                isDescriptionBelow
                keepsOrder={offered.keepsOrder}
                value={entryId}
                onValueChange={(next) => {
                  setEntryId(next);
                  setInput(untouched);
                }}
                placeholder={t`Choose an item`}
                searchPlaceholder={t`Search items`}
                emptyText={t`No item found`}
              />
            </Field>
          )}
          <div role="status">
            {shown && (
              <Verdict $isPossible={shown.isPossible}>
                {shown.isPossible ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}
                {shown.isPossible ? t`You can craft this.` : t`Something is missing.`}
              </Verdict>
            )}
            {cannot && <Text size={TextSize.Small}>{t`This item cannot be crafted.`}</Text>}
          </div>
          {isLoading && (
            <RecipePlaceholder>
              <Skeleton height="var(--space-5)" width="60%" />
              <Skeleton height="calc(var(--space-16) * 2)" />
              <VisuallyHidden role="status">{t`Asking the rule system`}</VisuallyHidden>
            </RecipePlaceholder>
          )}
          {entryId !== null && asked.status === OfferStatus.Failed && (
            <Alert
              tone={Tone.Danger}
              title={t`The rule system could not answer`}
              action={<Button onClick={asked.retry}>{t`Try again`}</Button>}
            />
          )}
          {shown && (
            <RecipeResult>
              {shown.lines.length > 0 && (
                <RequirementList aria-label={t`Requirements`}>
                  {shown.lines.map(({ text, met }, index) => (
                    <Requirement key={index} id={`${missingId}-${index}`} $isMet={met}>
                      {met ? <Check aria-hidden /> : <X aria-hidden />}
                      <span>
                        <VisuallyHidden>{met ? t`Met:` : t`Missing:`} </VisuallyHidden>
                        {text}
                      </span>
                    </Requirement>
                  ))}
                </RequirementList>
              )}
              {mayChangeTerms && (
                <TermsFields
                  coin={texts.coinName(shown.cost.currency)}
                  amount={shown.amount}
                  onAmountChange={(amount) => setInput((former) => ({ ...former, amount }))}
                  days={shown.days}
                  onDaysChange={(days) => setInput((former) => ({ ...former, days }))}
                />
              )}
              <HelpersField
                helpers={shown.recipe.helpers}
                value={shown.helpers}
                onChange={(helpers) => setInput((former) => ({ ...former, helpers }))}
              />
              <DescriptionList layout={DescriptionListLayout.Inline}>
                {!mayChangeTerms && <Fact term={t`Material cost`} value={texts.price(shown.recipe.cost)} />}
                <Fact
                  term={t`In your purse`}
                  value={[...purse.currencies]
                    .sort((first, second) => second.value - first.value)
                    .map(({ key }) =>
                      texts.price({
                        amount: purse.budget.find(({ currency }) => currency === key)?.amount ?? 0,
                        currency: key,
                      }),
                    )
                    .join(', ')}
                />
                {shown.days !== null && (!mayChangeTerms || shown.helpers > 0) && (
                  <Fact
                    term={t({ message: 'Time', context: 'duration of crafting' })}
                    value={texts.withHelpers(
                      texts.days(
                        daysLeft({
                          days: shown.days,
                          done: 0,
                          helpers: shown.helpers,
                          pace: shown.recipe.helpers?.pace,
                        }),
                      ),
                      shown.helpers,
                    )}
                  />
                )}
                <Yield quantity={shown.recipe.quantity} />
              </DescriptionList>
              {shown.recipe.note && (
                <Text size={TextSize.Small} color={TextColor.Muted}>
                  {measures.text(shown.recipe.note)}
                </Text>
              )}
            </RecipeResult>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant={ButtonVariant.Ghost} onClick={onClose}>
            {t`Cancel`}
          </Button>
          <Button
            variant={ButtonVariant.Primary}
            iconStart={<Hammer aria-hidden />}
            disabled={!shown?.canStart}
            isLoading={paidFrom !== null}
            aria-describedby={missing.join(' ') || undefined}
            onClick={shown?.start}
          >
            {t`Start crafting`}
          </Button>
        </DialogFooter>
      </CraftingDialogContent>
    </Dialog>
  );
}

function Fact({ term, value }: { term: string; value: string }) {
  return (
    <DescriptionItem>
      <DescriptionTerm>{term}</DescriptionTerm>
      <DescriptionDetails>{value}</DescriptionDetails>
    </DescriptionItem>
  );
}

function Yield({ quantity = 1 }: { quantity?: number }) {
  const { t } = useLingui();
  return quantity > 1 ? <Fact term={t`Yields`} value={t`${quantity} pieces`} /> : null;
}

type HelpersFieldProps = {
  helpers: CraftingRecipe['helpers'];
  value: number;
  onChange: (helpers: number) => void;
};

function HelpersField({ helpers, value, onChange }: HelpersFieldProps) {
  const { t } = useLingui();
  const measures = useMeasures();

  return (
    helpers && (
      <Field label={t`Helpers`} description={helpers.note && measures.text(helpers.note)}>
        <NumberInput
          value={value}
          min={0}
          max={helpers.pace.length}
          onValueChange={(next) => onChange(Math.round(next ?? 0))}
          decrementLabel={t`One helper less`}
          incrementLabel={t`One helper more`}
        />
      </Field>
    )
  );
}
