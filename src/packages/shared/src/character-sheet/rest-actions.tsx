import { useLingui } from '@lingui/react/macro';
import { BedDouble, Coffee, Repeat } from 'lucide-react';
import { type RefObject, useCallback, useMemo, useRef, useState } from 'react';

import {
  Alert,
  Button,
  ButtonVariant,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Tone,
} from '@lorewyrm/design-system';
import type { CharacterDraft, DerivedStats, PluginPack, SheetRest } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { useLocalize } from '../rule-engine/use-localize';
import { valueLabel } from '../rule-engine/value-label';
import { rollDie } from '../workflows/roll-dice';
import { type ChangeableChoice, useChoiceChanges } from './choice-changes-context';
import { OfferList, OfferRow, RestBar, RestRoot } from './rest-actions.styled';
import { RestDialog } from './rest-dialog';
import { diceLeft, restPatch } from './rest-patch';
import { type SheetPlay, useSheetPlay } from './sheet-play';
import { useDieLabel } from './use-die-label';

type RestActionsProps = { pack: PluginPack; character: CharacterDraft; stats: DerivedStats };

type Offer = { rest: SheetRest; settled: readonly string[] };

type ChangeButtonProps = ReturnType<typeof useChoiceChanges> & { buttonRef: RefObject<HTMLButtonElement | null> };

function ChangeButton({ choices, change, buttonRef }: ChangeButtonProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const [only, ...others] = choices;
  const label = t`Change choices`;

  if (!only) {
    return null;
  }
  if (others.length === 0) {
    return (
      <Button ref={buttonRef} iconStart={<Repeat aria-hidden />} onClick={() => change(only)}>
        {label}
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={buttonRef} iconStart={<Repeat aria-hidden />}>
          {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {choices.map((open) => (
          <DropdownMenuItem key={open.key} onSelect={() => change(open, { fallbackFocus: buttonRef })}>
            {localize(open.choice.label ?? { en: open.choice.id })}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type RestOfferProps = {
  rest: SheetRest;
  choices: readonly ChangeableChoice[];
  onChange: (choice: ChangeableChoice) => void;
  onKeep: (key: string) => void;
};

function RestOffer({ rest, choices, onChange, onKeep }: RestOfferProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const restName = localize(rest.label);

  return (
    <Alert tone={Tone.Info} role="status" title={t`You can change these choices after: ${restName}`}>
      <OfferList>
        {choices.map((open) => {
          const name = localize(open.choice.label ?? { en: open.choice.id });
          return (
            <OfferRow key={open.key}>
              <span>{name}</span>
              <div>
                <Button aria-label={t`Change ${name}`} onClick={() => onChange(open)}>
                  {t`Change`}
                </Button>
                <Button variant={ButtonVariant.Ghost} aria-label={t`Keep ${name}`} onClick={() => onKeep(open.key)}>
                  {t`Keep`}
                </Button>
              </div>
            </OfferRow>
          );
        })}
      </OfferList>
    </Alert>
  );
}

function RestButtons({ pack, character, stats, play }: RestActionsProps & { play: SheetPlay }) {
  const { t } = useLingui();
  const localize = useLocalize();
  const [asked, setAsked] = useState<SheetRest | null>(null);
  const dieLabel = useDieLabel();
  const rests = pack.sheet?.rests;
  const changes = useChoiceChanges();
  const changeButton = useRef<HTMLButtonElement>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const settle = (key: string) => setOffer((current) => current && { ...current, settled: [...current.settled, key] });
  const offered = offer
    ? changes.choices.filter(
        ({ key, rests: marked }) => marked.some(({ id }) => id === offer.rest.id) && !offer.settled.includes(key),
      )
    : [];

  const take = useCallback(
    (rest: SheetRest, dice = 0) => {
      const sides = stats.values[rest.spend?.sides ?? ''] ?? 0;
      const rolls = sides > 0 ? Array.from({ length: dice }, () => rollDie(sides)) : [];
      const { patch, restored } = restPatch(rest, stats, character.play ?? {}, rolls);
      const rolled = rolls.join(', ');
      play.changeWithUndo({
        title: localize(rest.label),
        description: rolls.length > 0 ? t`Rolled ${rolled}, restored ${restored}.` : undefined,
        patch,
        onSaved: () => setOffer({ rest, settled: [] }),
        onUndone: () => setOffer((current) => (current?.rest.id === rest.id ? null : current)),
      });
    },
    [character.play, localize, play, stats, t],
  );
  const start = useCallback((rest: SheetRest) => (rest.spend ? setAsked(rest) : take(rest)), [take]);

  const commands = useMemo(
    (): AppCommand[] =>
      (rests ?? []).map((rest) => ({
        id: `character.rest.${rest.id}`,
        title: localize(rest.label),
        section: AppCommandSection.Character,
        effect: AppCommandEffect.Change,
        icon: rest.spend ? <Coffee aria-hidden /> : <BedDouble aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => start(rest),
      })),
    [localize, rests, start],
  );
  useRegisterAppCommands(commands);

  if (!rests && changes.choices.length === 0) {
    return null;
  }
  return (
    <RestRoot>
      <RestBar>
        {rests?.map((rest) => (
          <Button
            key={rest.id}
            iconStart={rest.spend ? <Coffee aria-hidden /> : <BedDouble aria-hidden />}
            onClick={() => start(rest)}
          >
            {localize(rest.label)}
          </Button>
        ))}
        <ChangeButton {...changes} buttonRef={changeButton} />
      </RestBar>
      {offer && offered.length > 0 && (
        <RestOffer
          rest={offer.rest}
          choices={offered}
          onChange={(open) =>
            changes.change(open, { isAfterRest: true, onSaved: () => settle(open.key), fallbackFocus: changeButton })
          }
          onKeep={settle}
        />
      )}
      {asked?.spend && (
        <RestDialog
          label={localize(asked.label)}
          description={asked.description && localize(asked.description)}
          diceLabel={valueLabel(pack, asked.spend.resource, localize)}
          die={dieLabel(rests ?? [], asked.spend.resource, stats.values)}
          left={diceLeft(asked, stats, character.play ?? {})}
          onRest={(dice) => take(asked, dice)}
          onClose={() => setAsked(null)}
        />
      )}
    </RestRoot>
  );
}

export function RestActions(props: RestActionsProps) {
  const play = useSheetPlay();
  return play && <RestButtons {...props} play={play} />;
}
