import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';
import { useMemo } from 'react';

import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { noteGroupOf, noteText } from './notes';

export type NoteCommand = { bind: string; name: string; tab: string | null };

type NoteCommandsProps = {
  // As JSON, so that a render with the same notes does not register them again
  notes: string;
  character: CharacterDraft;
  edit: (bind: string, value: string) => void;
  onShowSection: (tab: string) => void;
};

export function NoteCommands({ notes, character, edit, onShowSection }: NoteCommandsProps) {
  const { t } = useLingui();
  const commands = useMemo(
    (): AppCommand[] =>
      (JSON.parse(notes) as NoteCommand[]).map(({ bind, name, tab }) => ({
        id: `character.${bind}`,
        title: t`Change ${name}`,
        section: AppCommandSection.Character,
        effect: AppCommandEffect.Change,
        icon: <Pencil aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => {
          if (tab) {
            onShowSection(tab);
          }
          edit(bind, noteText(character.play, noteGroupOf({ bind })));
        },
      })),
    [character.play, edit, notes, onShowSection, t],
  );
  useRegisterAppCommands(commands);
  return null;
}
