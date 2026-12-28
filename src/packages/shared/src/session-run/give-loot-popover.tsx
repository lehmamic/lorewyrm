import { useLingui } from '@lingui/react/macro';
import { HandCoins } from 'lucide-react';
import { useRef, useState } from 'react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  Field,
  NumberInput,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';
import { GiveBody, GiveCharacters } from './fight-loot.styled';
import type { LootRecipient } from './use-give-loot';

type GiveLootPopoverProps = {
  name: string;
  // How many can be given one by one
  count: number;
  recipients: readonly LootRecipient[];
  onGive: (recipient: LootRecipient, quantity: number) => void;
  onGiven: () => void;
};

export function GiveLootPopover({ name, count, recipients, onGive, onGiven }: GiveLootPopoverProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const hasGiven = useRef(false);
  const quantity = Math.min(chosen ?? count, count);

  return (
    <Popover
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        setChosen(null);
      }}
    >
      <PopoverTrigger asChild>
        <Button size={ControlSize.Small} iconStart={<HandCoins aria-hidden />} aria-label={t`Give ${name}`}>
          {t`Give`}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={t`Give ${name} to a character`}
        onCloseAutoFocus={(event) => {
          if (hasGiven.current) {
            // The trigger goes away with the last open item
            hasGiven.current = false;
            event.preventDefault();
            onGiven();
          }
        }}
      >
        <GiveBody>
          {recipients.length === 0 ? (
            <Text size={TextSize.Small} color={TextColor.Secondary}>
              {t`No active character is in this campaign yet.`}
            </Text>
          ) : (
            <>
              {count > 1 && (
                <Field label={t`How many`}>
                  <NumberInput
                    decrementLabel={t`One less`}
                    incrementLabel={t`One more`}
                    min={1}
                    max={count}
                    locale={locale}
                    value={quantity}
                    onValueChange={(next) => setChosen(next === null ? null : Math.round(next))}
                  />
                </Field>
              )}
              <GiveCharacters role="group" aria-label={t`Characters`}>
                {recipients.map((recipient) => (
                  <Button
                    key={recipient.id}
                    variant={ButtonVariant.Ghost}
                    onClick={() => {
                      hasGiven.current = true;
                      setIsOpen(false);
                      onGive(recipient, quantity);
                    }}
                  >
                    {recipient.name}
                  </Button>
                ))}
              </GiveCharacters>
            </>
          )}
        </GiveBody>
      </PopoverContent>
    </Popover>
  );
}
