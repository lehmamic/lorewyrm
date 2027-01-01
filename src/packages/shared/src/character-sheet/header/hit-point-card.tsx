import { useLingui } from '@lingui/react/macro';
import { HeartPlus, ShieldPlus, Swords } from 'lucide-react';
import { type ReactNode, useCallback, useId, useLayoutEffect, useRef, useState } from 'react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  HeadingSize,
  HitPointMeter,
  NumberInput,
  Text,
  TextColor,
  TextSize,
  VisuallyHidden,
} from '@lorewyrm/design-system';
import type { SheetSection } from '@lorewyrm/plugin-api';

import { NoteText } from '../../links/note-text';
import { HeaderLineHeading } from '../../plugin-display/header-line.styled';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { ValueName } from '../../rule-engine/value-name';
import { useSheetFeatures } from '../features/sheet-features-context';
import { useSectionHeading } from '../section-heading';
import { shownFields } from '../sheet-content';
import { useSheetPlay } from '../sheet-play';
import { type SheetContext, SheetSectionFields, type SheetSectionLevel } from '../sheet-section';
import { TemporaryChoice } from '../temporary-choice';
import { useHitPoints } from '../use-hit-points';
import { ResourceNote } from '../widgets/resource-list-widget.styled';
import { ValueEditor } from '../widgets/value-editor';
import { missingValue } from '../widgets/widget-props';
import { CardView, type ChosenView, shownView } from './card-view';
import {
  CardBody,
  CardHead,
  CardRoot,
  CardSwitch,
  DamageTint,
  HealTint,
  PointActions,
  Points,
  PointsLayout,
  PointTotal,
  PointTotals,
  PointValue,
  TemporaryAction,
} from './hit-point-card.styled';
import type { PlacedHitPoints } from './place-sections';

type HitPointCardProps = SheetContext & {
  points: PlacedHitPoints;
  atZero?: SheetSection;
  level: SheetSectionLevel;
};

type RemovedContent = { height: number; hadFocus: boolean };

const faceHeight = 'calc(var(--space-12) * 4.5)';

type CardContentProps = { minHeight?: string; onRemove: (removed: RemovedContent) => void; children: ReactNode };

function CardContent({ minHeight, onRemove, children }: CardContentProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const node = ref.current!;
    return () => onRemove({ height: node.offsetHeight, hadFocus: node.contains(document.activeElement) });
  }, [onRemove]);

  return (
    <CardBody ref={ref} $minHeight={minHeight}>
      {children}
    </CardBody>
  );
}

export function HitPointCard({ points, atZero, level, ...context }: HitPointCardProps) {
  const { pack, character, data } = context;
  const { section, field, others } = points;
  const { t } = useLingui();
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const play = useSheetPlay();
  const headingId = useId();
  const source = { character, stats: data.stats };
  const { hitPoints, current, status, amount, setAmount, amountRef, choice, damage, heal, setTemporary } = useHitPoints(
    {
      field,
      source,
      character,
    },
  );
  const { key, max, used, temporary } = hitPoints;
  const note = data.stats.resources?.[key]?.note;
  const label = field.label ? localize(field.label) : valueLabel(pack, key, localize);

  const isAtZero = !data.hasFailed && max > 0 && current === 0;
  const [chosen, setChosen] = useState<ChosenView>(null);
  if (chosen && chosen.isAtZero !== isAtZero) {
    setChosen(null);
  }
  const view = atZero ? shownView(isAtZero, chosen) : CardView.HitPoints;
  const atZeroShown = view === CardView.AtZero ? atZero : undefined;
  const shown = atZeroShown ?? section;
  const hidden = atZeroShown ? section : atZero;

  const switchRef = useRef<HTMLButtonElement>(null);
  const hasLostFocus = useRef(false);
  const [heldHeight, setHeldHeight] = useState<number>();
  const keepPlace = useCallback(({ height, hadFocus }: RemovedContent) => {
    setHeldHeight(height);
    hasLostFocus.current = hadFocus;
  }, []);
  useLayoutEffect(() => {
    if (hasLostFocus.current) {
      hasLostFocus.current = false;
      switchRef.current?.focus();
    }
  }, [view]);

  const { groupedKeys } = useSheetFeatures();
  const headingOf = useSectionHeading(context);
  const fields = shownFields(atZeroShown ? atZeroShown.fields : others, { character, data, find, groupedKeys });
  const shownLabel = localize(shown.label);
  const hiddenLabel = hidden && localize(hidden.label);

  return (
    <CardRoot aria-labelledby={headingId}>
      <CardHead>
        <HeaderLineHeading level={level} size={HeadingSize.Small} id={headingId}>
          {atZeroShown ? (
            headingOf(atZeroShown)
          ) : (
            <ValueName pack={pack} valueKey={key}>
              {shownLabel}
            </ValueName>
          )}
        </HeaderLineHeading>
        {hidden && (
          <CardSwitch
            ref={switchRef}
            variant={ButtonVariant.Ghost}
            size={ControlSize.Small}
            onClick={() => {
              setChosen({ view: atZeroShown ? CardView.HitPoints : CardView.AtZero, isAtZero });
              setAmount(null);
            }}
          >
            {t`Show ${hiddenLabel}`}
          </CardSwitch>
        )}
      </CardHead>
      <VisuallyHidden role="status">{`${label}: ${status}. ${shownLabel}`}</VisuallyHidden>
      <CardContent key={view} minHeight={atZero && (heldHeight ? `${heldHeight}px` : faceHeight)} onRemove={keepPlace}>
        {shown.description && (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {localize(shown.description)}
          </Text>
        )}
        {!atZeroShown && note && (
          <ResourceNote>
            <NoteText note={note} />
          </ResourceNote>
        )}
        {!atZeroShown && (
          <PointsLayout>
            <HitPointMeter label={label} current={current} max={max} valueLabel={status} temporary={temporary} />
            <Points $hasActions={play !== null}>
              <PointTotals>
                <PointTotal>
                  <dt>{t`Current`}</dt>
                  <PointValue $isMain>{current}</PointValue>
                </PointTotal>
                <PointTotal>
                  <dt>{t`Maximum`}</dt>
                  <PointValue>
                    {max}
                    <ValueEditor
                      edit={field.edit}
                      valueKey={`${key}.max`}
                      label={t`Maximum of ${label}`}
                      value={max}
                      character={character}
                    />
                  </PointValue>
                </PointTotal>
                <PointTotal>
                  <dt>{t`Temporary`}</dt>
                  <PointValue>{temporary > 0 ? temporary : missingValue}</PointValue>
                </PointTotal>
              </PointTotals>
              {play && (
                <>
                  <PointActions>
                    <Button
                      iconStart={
                        <HealTint>
                          <HeartPlus aria-hidden />
                        </HealTint>
                      }
                      disabled={used === 0}
                      onClick={heal}
                    >
                      {t`Heal`}
                    </Button>
                    <NumberInput
                      ref={amountRef}
                      aria-label={t`Amount`}
                      placeholder={t`Amount`}
                      value={amount}
                      onValueChange={setAmount}
                      min={0}
                      decrementLabel={t`Less`}
                      incrementLabel={t`More`}
                    />
                    <Button
                      iconStart={
                        <DamageTint>
                          <Swords aria-hidden />
                        </DamageTint>
                      }
                      onClick={damage}
                    >
                      {t`Damage`}
                    </Button>
                  </PointActions>
                  <TemporaryAction>
                    <Button
                      variant={ButtonVariant.Ghost}
                      size={ControlSize.Small}
                      iconStart={<ShieldPlus aria-hidden />}
                      onClick={setTemporary}
                    >
                      {t`Set temporary`}
                    </Button>
                  </TemporaryAction>
                </>
              )}
            </Points>
            {choice && <TemporaryChoice choice={choice} />}
          </PointsLayout>
        )}
        {fields.length > 0 && <SheetSectionFields section={shown} fields={fields} {...context} />}
      </CardContent>
    </CardRoot>
  );
}
