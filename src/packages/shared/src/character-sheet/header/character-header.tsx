import { type ReactNode, useId } from 'react';

import { Heading, HeadingSize, VisuallyHidden } from '@lorewyrm/design-system';
import type { SheetSection as SheetSectionData } from '@lorewyrm/plugin-api';

import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';
import { boundKey } from '../bind-value';
import { shownFields } from '../sheet-content';
import { type SheetContext, SheetSection, SheetSectionFields, type SheetSectionLevel } from '../sheet-section';
import { HeaderCore, HeaderLead, HeaderRoot, IdentityRoot } from './character-header.styled';
import { HitPointCard } from './hit-point-card';
import { IdentityLine } from './identity-line';
import { LevelProgress } from './level-progress';
import type { PlacedHeader } from './place-sections';

type CharacterHeaderProps = SheetContext & { header: PlacedHeader; level: SheetSectionLevel; rests: ReactNode };

function ProgressSection({
  section,
  level,
  ...context
}: SheetContext & { section: SheetSectionData; level: SheetSectionLevel }) {
  const { pack, character, data } = context;
  const headingId = useId();
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const fields = shownFields(section.fields, { character, data, find });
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

export function CharacterHeader({ header, level, rests, ...context }: CharacterHeaderProps) {
  const { identity, progress, hitPoints, atZero, core } = header;

  return (
    <HeaderRoot $hasCard={hitPoints !== undefined}>
      {hitPoints && (
        <HitPointCard
          points={{ ...hitPoints, section: inHeader(hitPoints.section) }}
          atZero={atZero && inHeader(atZero)}
          level={level}
          {...context}
        />
      )}
      <HeaderLead>
        {identity && <IdentityLine section={identity} level={level} {...context} />}
        {progress && <ProgressSection section={inHeader(progress)} level={level} {...context} />}
        {rests}
      </HeaderLead>
      {core.length > 0 && (
        <HeaderCore>
          {core.map((section) => (
            <SheetSection key={section.id} section={inHeader(section)} level={level} {...context} />
          ))}
        </HeaderCore>
      )}
    </HeaderRoot>
  );
}
