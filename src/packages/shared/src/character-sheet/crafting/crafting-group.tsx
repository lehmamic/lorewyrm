import { useLingui } from '@lingui/react/macro';
import { Hammer } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

import { Button, ButtonVariant, Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { Crafting } from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { useMeasures } from '../../measures/use-measures';
import { useSheetPlay } from '../sheet-play';
import type { WidgetProps } from '../widgets/widget-props';
import { ChangeTermsDialog } from './change-terms-dialog';
import { CraftItemDialog } from './craft-item-dialog';
import { CraftingBody, WorkList } from './crafting.styled';
import { addDay, cancelWork, changeHelpers, worksOf } from './crafting-patches';
import { useMayChangeTerms } from './crafting-terms';
import { useCraftingTexts } from './use-crafting-texts';
import { WorkRow } from './work-row';

type CraftingGroupProps = WidgetProps & {
  crafting: Crafting;
  // The search of the items, in lower case.
  query: string;
  lockId: string;
};

type Place = { id: string; position: number };

export function CraftingGroup(props: CraftingGroupProps) {
  const { crafting, character, data, find, pack, pluginId, localize, query, lockId } = props;
  const { t } = useLingui();
  const { locale } = useLocale();
  const measures = useMeasures();
  const texts = useCraftingTexts(crafting.currencies);
  const play = useSheetPlay();
  const mayChangeTerms = useMayChangeTerms();
  const [isCrafting, setIsCrafting] = useState(false);
  const [changing, setChanging] = useState<Place | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const craftRef = useRef<HTMLButtonElement>(null);
  const leaving = useRef<Place | null>(null);
  const content = { character, data, find };

  const works = worksOf(character.play).map(([id, work]) => {
    const entry = find(work.entry);
    const name = entry ? measures.text(localize(entry.name)) : work.entry;
    return { id, work, name, entryId: entry?.id ?? null };
  });
  const listed = works.map((one) => {
    const { name } = one;
    const alike = works.filter((other) => other.name === name);
    const index = alike.indexOf(one) + 1;
    const total = alike.length;
    return { ...one, copy: total > 1 ? t`${name}, ${index} of ${total}` : name };
  });
  const visible = listed.filter(({ name }) => name.toLocaleLowerCase(locale).includes(query));
  const shownIds = visible.map(({ id }) => id).join(' ');

  const focusAt = ({ id, position }: Place, control = '[data-add-day]') => {
    const rows = [...(rootRef.current?.querySelectorAll<HTMLElement>('[data-work]') ?? [])];
    const kept = rows.find((row) => row.dataset.work === id)?.querySelector<HTMLElement>(control);
    const next = rows[Math.min(position, rows.length - 1)]?.querySelector<HTMLElement>('[data-add-day]:enabled');
    (kept ?? next ?? craftRef.current)?.focus();
  };

  useLayoutEffect(() => {
    const gone = leaving.current;
    if (gone && !shownIds.split(' ').includes(gone.id)) {
      leaving.current = null;
      focusAt(gone);
    }
  }, [shownIds]);

  const actionsOf = ({ id, name }: (typeof listed)[number], position: number) =>
    play && {
      lockedBy: play.isFrozen ? lockId : undefined,
      onAddDay: () => {
        const change = addDay(content, id);
        if (!change) {
          return;
        }
        const { patch, undoPatch, isFinished } = change;
        leaving.current = isFinished ? { id, position } : null;
        const title = isFinished ? t`${name} is finished and in the inventory` : t`Day added to ${name}`;
        void play.changeWithUndo({ title, patch, undoPatch });
      },
      onHelpers: (helpers: number) => play.change(changeHelpers(id, helpers)),
      onChangeTerms: mayChangeTerms ? () => setChanging({ id, position }) : null,
      onCancel: () => {
        const cancelled = cancelWork(crafting, content, id);
        if (!cancelled) {
          return;
        }
        const { patch, undoPatch, isRefunded } = cancelled;
        leaving.current = { id, position };
        void play.changeWithUndo({
          title: t`Cancelled crafting ${name}`,
          description: isRefunded ? t`The cost was returned.` : t`The material is used up.`,
          patch,
          undoPatch,
        });
      },
    };

  const changed = changing && listed.find(({ id }) => id === changing.id);

  return (
    <CraftingBody ref={rootRef} data-group="crafting">
      {visible.length > 0 && (
        <WorkList aria-label={t`Running work`}>
          {visible.map((one, position) => (
            <WorkRow
              key={one.id}
              id={one.id}
              work={one.work}
              copy={one.copy}
              name={one.name}
              entryId={one.entryId}
              texts={texts}
              actions={actionsOf(one, position)}
            />
          ))}
        </WorkList>
      )}
      {visible.length === 0 && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {works.length === 0 ? t`You are not crafting anything.` : t`No item matches the search.`}
        </Text>
      )}
      {play && (
        <Button
          ref={craftRef}
          variant={ButtonVariant.Secondary}
          iconStart={<Hammer aria-hidden />}
          aria-describedby={play.isFrozen ? lockId : undefined}
          disabled={play.isFrozen}
          onClick={() => setIsCrafting(true)}
        >
          {t`Craft an item`}
        </Button>
      )}
      {play && isCrafting && (
        <CraftItemDialog
          pack={pack}
          pluginId={pluginId}
          crafting={crafting}
          character={character}
          content={content}
          onClose={() => setIsCrafting(false)}
          onReturnFocus={() => craftRef.current?.focus()}
        />
      )}
      {play && changing && changed && (
        <ChangeTermsDialog
          crafting={crafting}
          content={content}
          id={changed.id}
          work={changed.work}
          name={changed.name}
          onClose={() => setChanging(null)}
          onReturnFocus={() => focusAt(changing, '[data-change]')}
        />
      )}
    </CraftingBody>
  );
}
