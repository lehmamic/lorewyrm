import { type ReactNode, useContext, useId, useLayoutEffect } from 'react';

import { Heading, HeadingSize, VisuallyHidden } from '@lorewyrm/design-system';
import type { SheetField, SheetSection as SheetSectionData } from '@lorewyrm/plugin-api';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { boundKey } from '../bind-value';
import { useSheetFeatures } from '../features/sheet-features-context';
import { RestActions } from '../rest-actions';
import { shownFields } from '../sheet-content';
import { useSheetPlay } from '../sheet-play';
import { type SheetContext, SheetSection, SheetSectionFields, type SheetSectionLevel } from '../sheet-section';
import { HeadContext } from './head-context';
import { HitPointCard } from './hit-point-card';
import { IdentityLine } from './identity-line';
import { LevelProgress } from './level-progress';
import type { PlacedHeader } from './place-sections';
import { SheetHead } from './sheet-head';
import { IdentityRoot } from './sheet-head.styled';

type CharacterSheetHeadProps = SheetContext & { header: PlacedHeader; level: SheetSectionLevel };

function ProgressSection({
  section,
  level,
  ...context
}: SheetContext & { section: SheetSectionData; level: SheetSectionLevel }) {
  const { pack, character, data } = context;
  const headingId = useId();
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const { groupedKeys } = useSheetFeatures();
  const fields = shownFields(section.fields, { character, data, find, groupedKeys });
  const experience = fields.find(({ widget }) => widget === 'experience');
  const others = fields.filter((field) => field !== experience);

  return (
    <IdentityRoot aria-labelledby={headingId}>
      <VisuallyHidden asChild>
        <Heading level={level} size={HeadingSize.Small} id={headingId}>
          {localize(section.label)}
        </Heading>
      </VisuallyHidden>
      {experience && (
        <LevelProgress
          pack={pack}
          field={experience}
          label={experience.label ? localize(experience.label) : valueLabel(pack, boundKey(experience.bind), localize)}
          source={{ character, stats: data.stats }}
          character={character}
        />
      )}
      {others.length > 0 && <SheetSectionFields section={section} fields={others} {...context} />}
    </IdentityRoot>
  );
}

const inHeader = (section: SheetSectionData): SheetSectionData => ({
  ...section,
  layout: section.layout ?? 'columns',
});

const framedWidgets = new Set<SheetField['widget']>(['conditions', 'value-list']);

export function CharacterSheetHead({ header, level, ...context }: CharacterSheetHeadProps) {
  const { identity, progress, hitPoints, atZero, layout, sections } = header;
  const head = useContext(HeadContext);
  const play = useSheetPlay();
  const hasRests = play !== null && context.pack.sheet?.rests !== undefined;
  const onSheetHead = head?.onSheetHead;

  useLayoutEffect(() => onSheetHead?.(), [onSheetHead]);

  const drawn = (section: SheetSectionData): ReactNode => {
    if (section === identity) {
      return <IdentityLine section={section} level={level} {...context} />;
    }
    if (section === progress) {
      return <ProgressSection section={inHeader(section)} level={level} {...context} />;
    }
    return <SheetSection section={inHeader(section)} level={level} {...context} />;
  };
  const isFramed = (section: SheetSectionData) =>
    section !== identity && section !== progress && section.fields.some(({ widget }) => framedWidgets.has(widget));

  return (
    <SheetHead
      layout={layout}
      coverUrl={head?.parts.coverUrl}
      sections={new Map(sections.map((section) => [section.id, drawn(section)]))}
      framed={new Set(sections.filter(isFramed).map(({ id }) => id))}
      parts={{
        avatar: head?.parts.avatar,
        name: head?.parts.name,
        status: head?.parts.status,
        rests: hasRests && <RestActions pack={context.pack} character={context.character} stats={context.data.stats} />,
        hitPoints: hitPoints && (
          <HitPointCard
            points={{ ...hitPoints, section: inHeader(hitPoints.section) }}
            atZero={atZero && inHeader(atZero)}
            level={level}
            {...context}
          />
        ),
      }}
    />
  );
}
