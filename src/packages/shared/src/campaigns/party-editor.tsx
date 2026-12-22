import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { Button, ControlSize, Field, Input, Tag } from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { maxPlannedPlayers, type PartyDraft } from './party-draft';
import { PartyEditorRoot, PlayerInputRow, PlayerList } from './party-editor.styled';

type PartyEditorProps = {
  value: PartyDraft;
  onChange: (value: PartyDraft) => void;
};

export function PartyEditor({ value, onChange }: PartyEditorProps) {
  const { t } = useLingui();
  const [player, setPlayer] = useState('');
  useAnnounceUnsavedInput(player.trim() !== '');
  const isFull = value.plannedPlayers.length >= maxPlannedPlayers;

  const addPlayer = (event: FormEvent) => {
    event.preventDefault();
    const name = player.trim();

    if (!name || isFull) {
      return;
    }

    onChange({ ...value, plannedPlayers: [...value.plannedPlayers, name] });
    setPlayer('');
  };

  return (
    <PartyEditorRoot>
      <Field label={t`Party name`} description={t`Optional, e.g. the name your group gave itself.`}>
        <Input
          value={value.name}
          maxLength={120}
          onChange={(event) => onChange({ ...value, name: event.target.value })}
        />
      </Field>
      <Field
        label={t`Planned players`}
        description={t`Who will play? Invitations follow once members can be invited. Up to ${maxPlannedPlayers}.`}
      >
        <PlayerInputRow onSubmit={addPlayer}>
          <Input
            value={player}
            maxLength={100}
            disabled={isFull}
            placeholder={t`Name of a player`}
            onChange={(event) => setPlayer(event.target.value)}
          />
          <Button
            type="submit"
            size={ControlSize.Medium}
            iconStart={<Plus aria-hidden />}
            disabled={!player.trim() || isFull}
          >
            {t`Add`}
          </Button>
        </PlayerInputRow>
      </Field>
      {value.plannedPlayers.length > 0 && (
        <PlayerList aria-label={t`Planned players`}>
          {value.plannedPlayers.map((name, index) => (
            <li key={`${name}-${index}`}>
              <Tag
                removeLabel={t`Remove ${name}`}
                onRemove={() =>
                  onChange({
                    ...value,
                    plannedPlayers: value.plannedPlayers.filter((_, position) => position !== index),
                  })
                }
              >
                {name}
              </Tag>
            </li>
          ))}
        </PlayerList>
      )}
    </PartyEditorRoot>
  );
}
