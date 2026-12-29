import { Plus } from 'lucide-react';
import { type ReactNode, useId, useMemo } from 'react';

import { HeadingSize } from '@lorewyrm/design-system';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { HeaderLineHeading } from '../plugin-display/header-line.styled';
import type { SheetSectionLevel } from './sheet-section';
import { SectionRoot } from './sheet-section.styled';

// A group of the app after the notes, or under the sheet when no tab has notes. Never on paper.
export type ExtraGroup = {
  id: string;
  label: string;
  content: ReactNode;
  add: { title: string; run: () => void } | null;
};

export function ExtraGroupSection({ group, level }: { group: ExtraGroup; level: SheetSectionLevel }) {
  const headingId = useId();

  return (
    <SectionRoot aria-labelledby={headingId}>
      <HeaderLineHeading level={level} size={HeadingSize.Small} id={headingId}>
        {group.label}
      </HeaderLineHeading>
      {group.content}
    </SectionRoot>
  );
}

type ExtraGroupCommandProps = {
  id: string;
  title: string;
  run: () => void;
  tab: string | null;
  onShowSection: (tab: string) => void;
};

export function ExtraGroupCommand({ id, title, run, tab, onShowSection }: ExtraGroupCommandProps) {
  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: `character.${id}.add`,
        title,
        section: AppCommandSection.Character,
        effect: AppCommandEffect.Change,
        icon: <Plus aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => {
          if (tab) {
            onShowSection(tab);
          }
          run();
        },
      },
    ],
    [id, onShowSection, run, tab, title],
  );
  useRegisterAppCommands(commands);
  return null;
}
