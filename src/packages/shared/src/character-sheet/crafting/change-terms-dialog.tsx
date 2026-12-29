import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useState } from 'react';

import {
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Text,
  TextSize,
} from '@lorewyrm/design-system';
import type { Crafting, CraftingWork } from '@lorewyrm/plugin-api';

import { useSheetPlay } from '../sheet-play';
import { CraftingDialogContent, RecipeResult } from './crafting.styled';
import { changeTerms, type CraftingContent, priceOfWorth } from './crafting-patches';
import { TermsFields } from './terms-fields';
import { useCraftingTexts } from './use-crafting-texts';

type ChangeTermsDialogProps = {
  crafting: Crafting;
  content: CraftingContent;
  id: string;
  work: CraftingWork;
  name: string;
  onClose: () => void;
  onReturnFocus: () => void;
};

export function ChangeTermsDialog({
  crafting,
  content,
  id,
  work,
  name,
  onClose,
  onReturnFocus,
}: ChangeTermsDialogProps) {
  const { t } = useLingui();
  const play = useSheetPlay()!;
  const texts = useCraftingTexts(crafting.currencies);
  const [amount, setAmount] = useState<number | null>(work.cost.amount);
  const [days, setDays] = useState<number | null>(work.days);
  const change = amount === null || days === null ? null : changeTerms(crafting, content, id, { amount, days });
  const missing =
    change?.kind === 'missing' ? priceOfWorth(crafting.currencies, change.missing, work.cost.currency) : null;
  const money = missing && texts.price(missing);
  const isUnchanged = amount === work.cost.amount && days === work.days;

  const difference = () => {
    const by = (amount ?? work.cost.amount) - work.cost.amount;
    const price = texts.price({ amount: Math.abs(by), currency: work.cost.currency });
    if (by === 0) {
      return t`Nothing is paid or returned.`;
    }
    return by > 0 ? t`You pay ${price}.` : t`You get ${price} back.`;
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (change?.kind !== 'changed' || isUnchanged || play.isFrozen) {
      return;
    }
    const { patch, undoPatch, isFinished } = change;
    void play.changeWithUndo({
      title: isFinished ? t`${name} is finished and in the inventory` : t`Changed cost and time of ${name}`,
      patch,
      undoPatch,
    });
    onClose();
  };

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
          <DialogTitle>{t`Change cost and time`}</DialogTitle>
          <DialogDescription>{name}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save}>
          <DialogBody>
            <RecipeResult>
              <TermsFields
                coin={texts.coinName(work.cost.currency)}
                amount={amount}
                onAmountChange={setAmount}
                amountError={
                  money ? (missing.amount === 1 ? t`${money} is missing` : t`${money} are missing`) : undefined
                }
                days={days}
                onDaysChange={setDays}
              />
              <div role="status">
                {change?.kind !== 'missing' && <Text size={TextSize.Small}>{difference()}</Text>}
                {days !== null && days <= work.done && <Text size={TextSize.Small}>{t`This finishes the work.`}</Text>}
              </div>
            </RecipeResult>
          </DialogBody>
          <DialogFooter>
            <Button variant={ButtonVariant.Ghost} onClick={onClose}>
              {t`Cancel`}
            </Button>
            <Button
              type="submit"
              variant={ButtonVariant.Primary}
              disabled={change?.kind !== 'changed' || isUnchanged || play.isFrozen}
            >
              {t`Save`}
            </Button>
          </DialogFooter>
        </form>
      </CraftingDialogContent>
    </Dialog>
  );
}
