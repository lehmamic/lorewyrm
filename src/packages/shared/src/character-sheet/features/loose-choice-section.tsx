import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { HeadingSize } from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import type { ChosenList } from '../../features/chosen-lists';
import { HeaderLineHeading } from '../../plugin-display/header-line.styled';
import type { SheetSectionLevel } from '../sheet-section';
import { SectionRoot } from '../sheet-section.styled';
import { ChoiceRows } from './choice-rows';

type LooseChoiceSectionProps = {
  lists: readonly ChosenList[] | undefined;
  pack: PluginPack;
  character: CharacterDraft;
  level: SheetSectionLevel;
};

export function LooseChoiceSection({ lists, pack, character, level }: LooseChoiceSectionProps) {
  const { t } = useLingui();
  const headingId = useId();

  if (!lists || lists.length === 0) {
    return null;
  }
  return (
    <SectionRoot aria-labelledby={headingId}>
      <HeaderLineHeading level={level} size={HeadingSize.Small} id={headingId}>
        {t`Other choices`}
      </HeaderLineHeading>
      <ChoiceRows lists={lists} pack={pack} character={character} />
    </SectionRoot>
  );
}
