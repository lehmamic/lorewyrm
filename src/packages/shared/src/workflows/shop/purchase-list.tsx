import { useLingui } from '@lingui/react/macro';
import { Minus, Undo2 } from 'lucide-react';
import { useId } from 'react';

import { Badge, Button, ButtonVariant, ControlSize, Heading, HeadingSize, Tone } from '@lorewyrm/design-system';

import { EntryName } from '../../links/entry-name';
import { PurchaseActions, PurchaseEntries, PurchaseItem, PurchaseName, PurchaseRoot } from './shop.styled';

export type BoughtItem = {
  key: string;
  entryId: string;
  name: string;
  quantity: number;
  price: string | null;
  isNotSold: boolean;
  // How many pieces one step gives back, and down to how many.
  step: number;
  keeps: number;
};

type PurchaseListProps = {
  items: readonly BoughtItem[];
  onGiveBack: (item: BoughtItem, index: number, quantity: number) => void;
};

export function PurchaseList({ items, onGiveBack }: PurchaseListProps) {
  const { t } = useLingui();
  const headingId = useId();

  if (items.length === 0) {
    return null;
  }
  return (
    <PurchaseRoot>
      <Heading level={4} size={HeadingSize.Small} id={headingId}>
        {t`Bought`}
      </Heading>
      <PurchaseEntries aria-labelledby={headingId}>
        {items.map((item, index) => {
          const { key, entryId, name, quantity, price, isNotSold, step, keeps } = item;
          const isStepped = !isNotSold && quantity - step > keeps;
          return (
            <PurchaseItem key={key}>
              <PurchaseName>
                <EntryName entryId={entryId}>{name}</EntryName>
                <span>{` ×${quantity}`}</span>
                {isNotSold && <Badge tone={Tone.Danger}>{t`Not sold`}</Badge>}
              </PurchaseName>
              <span>{price}</span>
              {quantity > keeps && (
                <PurchaseActions>
                  {isStepped && (
                    <Button
                      variant={ButtonVariant.Ghost}
                      size={ControlSize.Small}
                      iconStart={<Minus aria-hidden />}
                      data-give-back={index}
                      aria-label={step > 1 ? t`Give back ${step} of ${name}` : t`Give back one of ${name}`}
                      onClick={() => onGiveBack(item, index, quantity - step)}
                    >
                      {step}
                    </Button>
                  )}
                  <Button
                    variant={ButtonVariant.Secondary}
                    size={ControlSize.Small}
                    iconStart={<Undo2 aria-hidden />}
                    data-give-back={index}
                    aria-label={t`Give back ${name}`}
                    onClick={() => onGiveBack(item, index, keeps)}
                  >
                    {t`Give back`}
                  </Button>
                </PurchaseActions>
              )}
            </PurchaseItem>
          );
        })}
      </PurchaseEntries>
    </PurchaseRoot>
  );
}
