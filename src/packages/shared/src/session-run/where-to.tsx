import { useLingui } from '@lingui/react/macro';
import { Check, Plus, Undo2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import {
  Badge,
  Button,
  Card,
  CardVariant,
  Combobox,
  Field,
  Heading,
  HeadingSize,
  Input,
  Kbd,
} from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import {
  ColumnHint,
  NoteForm,
  SceneColumn,
  TransitionButton,
  TransitionCondition,
  TransitionHeading,
  TransitionHistory,
  TransitionList,
} from './scene-tab.styled';
import type { SceneRef } from './session-path';

const noteMaximumLength = 2_000;
const shortcutCount = 9;

type WhereToProps = {
  scenes: readonly SceneRef[];
  expectedIds: readonly string[];
  transitions: readonly { scene: SceneRef; condition: string | null }[];
  visited: ReadonlySet<string>;
  playedTextOf: (sceneId: string) => string | undefined;
  hasScene: boolean;
  canStepBack: boolean;
  onGoTo: (scene: SceneRef) => void;
  onStepBack: () => void;
  onAddNote: (note: string) => void;
};

export function WhereTo({
  scenes,
  expectedIds,
  transitions,
  visited,
  playedTextOf,
  hasScene,
  canStepBack,
  onGoTo,
  onStepBack,
  onAddNote,
}: WhereToProps) {
  const { t } = useLingui();
  const [note, setNote] = useState('');
  useAnnounceUnsavedInput(note.trim() !== '');
  const expected = expectedIds.flatMap((id) => scenes.find((scene) => scene.id === id) ?? []);
  const others = scenes.filter(({ id }) => !expectedIds.includes(id));
  const optionOf = (scene: SceneRef, group: string) => ({
    value: scene.id,
    label: scene.name,
    keywords: [...(scene.searchTexts ?? [])],
    description:
      [visited.has(scene.id) ? t`Already played in this session` : null, playedTextOf(scene.id)]
        .filter(Boolean)
        .join(' · ') || undefined,
    group,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (note.trim()) {
      onAddNote(note);
      setNote('');
    }
  };

  return (
    <SceneColumn aria-labelledby="run-to-heading">
      <Heading level={2} size={HeadingSize.Small} id="run-to-heading">
        {t`Where to`}
      </Heading>
      {transitions.length > 0 ? (
        <TransitionList aria-labelledby="run-to-heading">
          {transitions.map(({ scene, condition }, index) => {
            const playedText = playedTextOf(scene.id);

            return (
              <li key={scene.id}>
                <Card asChild variant={CardVariant.Interactive}>
                  <TransitionButton
                    type="button"
                    aria-keyshortcuts={index < shortcutCount ? String(index + 1) : undefined}
                    onClick={() => onGoTo(scene)}
                  >
                    <TransitionHeading>
                      {index < shortcutCount && <Kbd aria-hidden>{index + 1}</Kbd>}
                      {scene.name}
                    </TransitionHeading>
                    {condition && <TransitionCondition>{condition}</TransitionCondition>}
                    {playedText && (
                      <TransitionHistory>
                        <Check aria-hidden />
                        {playedText}
                      </TransitionHistory>
                    )}
                    {visited.has(scene.id) && (
                      <span>
                        <Badge icon={<Check aria-hidden />}>{t`Already played in this session`}</Badge>
                      </span>
                    )}
                  </TransitionButton>
                </Card>
              </li>
            );
          })}
        </TransitionList>
      ) : (
        hasScene && <ColumnHint>{t`No next scene is planned. Jump to any other scene.`}</ColumnHint>
      )}
      {scenes.length > 0 && (
        <Field label={t`Other scene`}>
          <Combobox
            options={[
              ...expected.map((scene) => optionOf(scene, t`Expected in this session`)),
              ...others.map((scene) => optionOf(scene, t`All scenes`)),
            ]}
            value={null}
            onValueChange={(id) => {
              const scene = scenes.find((candidate) => candidate.id === id);
              if (scene) {
                onGoTo(scene);
              }
            }}
            placeholder={t`Jump to a scene`}
            searchPlaceholder={t`Search scenes`}
            emptyText={t`No scene found`}
          />
        </Field>
      )}
      <Button
        fullWidth
        iconStart={<Undo2 aria-hidden />}
        disabled={!canStepBack}
        aria-keyshortcuts="Backspace"
        onClick={onStepBack}
      >
        {t`Step back`}
      </Button>
      <NoteForm onSubmit={submit}>
        <Field label={t`Improvised…`} description={t`Something that is in no scene. It becomes a note on the path.`}>
          <Input
            value={note}
            maxLength={noteMaximumLength}
            placeholder={t`They bribed the guard`}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
        <Button type="submit" iconStart={<Plus aria-hidden />} disabled={!note.trim()}>
          {t`Add to the path`}
        </Button>
      </NoteForm>
    </SceneColumn>
  );
}
