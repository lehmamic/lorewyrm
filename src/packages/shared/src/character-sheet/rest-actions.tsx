import { useLingui } from '@lingui/react/macro';
import { BedDouble, Coffee } from 'lucide-react';
import { createRef, useCallback, useMemo, useState } from 'react';

import { Alert, Button, ButtonVariant, Tone } from '@lorewyrm/design-system';
import type { CharacterDraft, DerivedStats, PluginPack, SheetRest } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { useListsName } from '../characters/use-lists-name';
import { changesAt, type ChosenList, type OfferedRow, offeredRows, settledBy } from '../features/chosen-lists';
import { noteParts } from '../links/note-parts';
import { partsText } from '../links/text-part';
import { useMeasures } from '../measures/use-measures';
import { useLocalize } from '../rule-engine/use-localize';
import { valueLabel } from '../rule-engine/value-label';
import { rollDie } from '../workflows/roll-dice';
import { useChoiceChanges } from './choice-changes-context';
import { returnedUses } from './resource-recharge';
import { OfferList, OfferRow, RestBar, RestRoot } from './rest-actions.styled';
import { RestDialog, type ReturnedRow } from './rest-dialog';
import { restPatch } from './rest-patch';
import { type DiceCounts, diceLeft, rollableDice, shownSpends, spendsOf } from './rest-spends';
import { shownResources } from './sheet-content';
import { type SheetPlay, useSheetPlay } from './sheet-play';
import { useDieLabel } from './use-die-label';

type RestActionsProps = { pack: PluginPack; character: CharacterDraft; stats: DerivedStats };

type Offer = { rest: SheetRest; settled: readonly string[] };

function iconOf(rest: SheetRest) {
  return spendsOf(rest).length > 0 ? <Coffee aria-hidden /> : <BedDouble aria-hidden />;
}

type RestOfferProps = {
  rest: SheetRest;
  rows: readonly OfferedRow[];
  nameOf: (lists: readonly ChosenList[]) => string;
  onChange: (row: OfferedRow) => void;
  onKeep: (row: OfferedRow) => void;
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
                <Button variant={ButtonVariant.Ghost} aria-label={t`Keep ${name}`} onClick={() => onKeep(row)}>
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
  const measures = useMeasures();
  const rests = pack.sheet?.rests;
  const changes = useChoiceChanges();
  const buttons = useMemo(() => new Map((rests ?? []).map(({ id }) => [id, createRef<HTMLButtonElement>()])), [rests]);
  const nameOf = useListsName(pack);
  const [offer, setOffer] = useState<Offer | null>(null);
  const settle = (row: OfferedRow) =>
    setOffer((current) => current && { ...current, settled: [...current.settled, ...settledBy(row)] });
  const offered = offer
    ? offeredRows(
        changes.changeable.filter((list) => changesAt(list, offer.rest.id)),
        offer.settled,
      )
    : [];

  const take = useCallback(
    (rest: SheetRest, dice: DiceCounts = {}) => {
      const counts = rollableDice(rest, stats, dice);
      const kinds = shownSpends(rest, stats);
      const rolls = Object.fromEntries(
        kinds.map(({ resource, sides }) => [
          resource,
          Array.from({ length: counts[resource] ?? 0 }, () => rollDie(stats.values[sides] ?? 0)),
        ]),
      );
      const { patch, restored } = restPatch(rest, stats, character.play ?? {}, rolls);
      const rolled = kinds
        .filter(({ resource }) => rolls[resource]!.length > 0)
        .map(({ resource, sides }) => {
          const results = rolls[resource]!.join(', ');
          return kinds.length > 1 ? `${dieLabel(stats.values[sides])}: ${results}` : results;
        })
        .join(' · ');
      void play.changeWithUndo({
        title: localize(rest.label),
        description: rolled ? t`Rolled ${rolled}, restored ${restored}.` : undefined,
        patch,
        onSaved: () => setOffer({ rest, settled: [] }),
        onUndone: () => setOffer((current) => (current?.rest.id === rest.id ? null : current)),
      });
    },
    [character.play, dieLabel, localize, play, stats, t],
  );
  const returnsOf = useCallback(
    (rest: SheetRest, dice: DiceCounts = {}): ReturnedRow[] => {
      const returned = returnedUses(rest, stats, character.play ?? {}, rollableDice(rest, stats, dice));
      if (!returned.some(({ isLimited }) => isLimited)) {
        return [];
      }
      const marks = new Set(
        (pack.sheet?.sections ?? [])
          .flatMap(({ fields }) => fields)
          .filter(({ widget, marks }) => widget === 'resource-list' && marks)
          .flatMap((field) => shownResources(field, { character, data: { stats } }))
          .map(({ key }) => key),
      );
      return returned.map(({ key, count }) => {
        const note = stats.resources?.[key]?.note;
        return {
          key,
          name: valueLabel(pack, key, localize),
          note: note && partsText(noteParts(note, localize, measures.text)),
          count,
          isMark: marks.has(key),
        };
      });
    },
    [character, localize, measures.text, pack, stats],
  );
  const start = useCallback(
    (rest: SheetRest) => {
      if (shownSpends(rest, stats).length > 0 || returnsOf(rest).length > 0) {
        setAsked(rest);
      } else {
        take(rest);
      }
    },
    [returnsOf, stats, take],
  );

  const commands = useMemo(
    (): AppCommand[] =>
      (rests ?? []).map((rest) => ({
        id: `character.rest.${rest.id}`,
        title: localize(rest.label),
        section: AppCommandSection.Character,
        effect: AppCommandEffect.Change,
        icon: iconOf(rest),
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
          <Button key={rest.id} ref={buttons.get(rest.id)} iconStart={iconOf(rest)} onClick={() => start(rest)}>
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
            changes.change(row.lists, {
              rest: offer.rest,
              onSaved: () => settle(row),
              fallbackFocus: buttons.get(offer.rest.id),
            })
          }
          onKeep={settle}
        />
      )}
      {asked && (
        <RestDialog
          label={localize(asked.label)}
          description={asked.description && localize(asked.description)}
          spends={shownSpends(asked, stats).map((spend) => ({
            resource: spend.resource,
            diceLabel: valueLabel(pack, spend.resource, localize),
            die: dieLabel(stats.values[spend.sides]),
            left: diceLeft(spend, stats, character.play ?? {}),
          }))}
          returnsOf={(dice) => returnsOf(asked, dice)}
          onRest={(dice) => take(asked, dice)}
          onClose={() => setAsked(null)}
          onReturnFocus={() => buttons.get(asked.id)?.current?.focus()}
        />
      )}
    </RestRoot>
  );
}

export function RestActions(props: RestActionsProps) {
  const play = useSheetPlay();
  return play && <RestButtons {...props} play={play} />;
}
