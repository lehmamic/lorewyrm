import { useLingui } from '@lingui/react/macro';
import { BedDouble, Coffee } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';

import { Alert, Button, ButtonVariant, Tone } from '@lorewyrm/design-system';
import type { CharacterDraft, DerivedStats, PluginPack, SheetRest } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { useListsName } from '../characters/use-lists-name';
import { changesAt, type ChosenList } from '../features/chosen-lists';
import { useLocalize } from '../rule-engine/use-localize';
import { valueLabel } from '../rule-engine/value-label';
import { rollDie } from '../workflows/roll-dice';
import { useChoiceChanges } from './choice-changes-context';
import { OfferList, OfferRow, RestBar, RestRoot } from './rest-actions.styled';
import { RestDialog } from './rest-dialog';
import { diceLeft, restPatch } from './rest-patch';
import { type SheetPlay, useSheetPlay } from './sheet-play';
import { useDieLabel } from './use-die-label';

type RestActionsProps = { pack: PluginPack; character: CharacterDraft; stats: DerivedStats };

type Offer = { rest: SheetRest; settled: readonly string[] };

type OfferedRow = { id: string; lists: ChosenList[] };

function rowsOf(lists: readonly ChosenList[]): OfferedRow[] {
  const rows = new Map<string, ChosenList[]>();
  for (const list of lists) {
    const id = list.featureId ?? list.id;
    rows.set(id, [...(rows.get(id) ?? []), list]);
  }
  return [...rows].map(([id, grouped]) => ({ id, lists: grouped }));
}

type RestOfferProps = {
  rest: SheetRest;
  rows: readonly OfferedRow[];
  nameOf: (lists: readonly ChosenList[]) => string;
  onChange: (row: OfferedRow) => void;
  onKeep: (id: string) => void;
};

function RestOffer({ rest, rows, nameOf, onChange, onKeep }: RestOfferProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const restName = localize(rest.label);

  return (
    <Alert tone={Tone.Info} role="status" title={t`You can change these choices after: ${restName}`}>
      <OfferList>
        {rows.map((row) => {
          const name = nameOf(row.lists);
          return (
            <OfferRow key={row.id}>
              <span>{name}</span>
              <div>
                <Button aria-label={t`Change ${name}`} onClick={() => onChange(row)}>
                  {t`Change`}
                </Button>
                <Button variant={ButtonVariant.Ghost} aria-label={t`Keep ${name}`} onClick={() => onKeep(row.id)}>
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
  const restButton = useRef<HTMLButtonElement | null>(null);
  const nameOf = useListsName(pack);
  const [offer, setOffer] = useState<Offer | null>(null);
  const settle = (id: string) => setOffer((current) => current && { ...current, settled: [...current.settled, id] });
  const offered = offer
    ? rowsOf(changes.changeable.filter((list) => changesAt(list, offer.rest.id))).filter(
        ({ id }) => !offer.settled.includes(id),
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

  if (!rests) {
    return null;
  }
  return (
    <RestRoot>
      <RestBar>
        {rests.map((rest) => (
          <Button
            key={rest.id}
            ref={offer?.rest.id === rest.id ? restButton : undefined}
            iconStart={rest.spend ? <Coffee aria-hidden /> : <BedDouble aria-hidden />}
            onClick={() => start(rest)}
          >
            {localize(rest.label)}
          </Button>
        ))}
      </RestBar>
      {offer && offered.length > 0 && (
        <RestOffer
          rest={offer.rest}
          rows={offered}
          nameOf={nameOf}
          onChange={(row) =>
            changes.change(row.lists, { rest: offer.rest, onSaved: () => settle(row.id), fallbackFocus: restButton })
          }
          onKeep={settle}
        />
      )}
      {asked?.spend && (
        <RestDialog
          label={localize(asked.label)}
          description={asked.description && localize(asked.description)}
          diceLabel={valueLabel(pack, asked.spend.resource, localize)}
          die={dieLabel(stats.values[asked.spend.sides])}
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
