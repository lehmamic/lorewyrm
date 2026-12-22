import { useLingui } from '@lingui/react/macro';
import { BedDouble, Coffee } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';

import { Button } from '@lorewyrm/design-system';
import type { CharacterDraft, DerivedStats, PluginPack, SheetRest } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { useLocalize } from '../rule-engine/use-localize';
import { valueLabel } from '../rule-engine/value-label';
import { rollDie } from '../workflows/roll-dice';
import { RestBar } from './rest-actions.styled';
import { RestDialog } from './rest-dialog';
import { diceLeft, restPatch } from './rest-patch';
import { type SheetPlay, useSheetPlay } from './sheet-play';

type RestActionsProps = { pack: PluginPack; character: CharacterDraft; stats: DerivedStats };

function RestButtons({ pack, character, stats, play }: RestActionsProps & { play: SheetPlay }) {
  const { t } = useLingui();
  const localize = useLocalize();
  const [asked, setAsked] = useState<SheetRest | null>(null);
  const rests = pack.sheet?.rests;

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
    <RestBar>
      {rests.map((rest) => (
        <Button
          key={rest.id}
          iconStart={rest.spend ? <Coffee aria-hidden /> : <BedDouble aria-hidden />}
          onClick={() => start(rest)}
        >
          {localize(rest.label)}
        </Button>
      ))}
      {asked?.spend && (
        <RestDialog
          label={localize(asked.label)}
          description={asked.description && localize(asked.description)}
          diceLabel={valueLabel(pack, asked.spend.resource, localize)}
          sides={stats.values[asked.spend.sides] ?? 0}
          left={diceLeft(asked, stats, character.play ?? {})}
          onRest={(dice) => take(asked, dice)}
          onClose={() => setAsked(null)}
        />
      )}
    </RestBar>
  );
}

export function RestActions(props: RestActionsProps) {
  const play = useSheetPlay();
  return play && <RestButtons {...props} play={play} />;
}
