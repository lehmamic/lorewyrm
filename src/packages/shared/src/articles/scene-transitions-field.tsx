import { useLingui } from '@lingui/react/macro';
import { Plus, Trash2 } from 'lucide-react';
import { useRef } from 'react';

import { Button, ControlSize, Heading, HeadingSize, IconButton, Input } from '@lorewyrm/design-system';

import { ArticleCategory } from './article-category';
import type { ArticleListItem } from './article-list-item';
import { ArticleReferenceField } from './article-reference-field';
import type { SceneTransitionDraft } from './scene-transition-drafts';
import { conditionMaxLength } from './scene-transitions';
import {
  SceneTransitionItem,
  SceneTransitionItems,
  SceneTransitionRow,
  SceneTransitionsRoot,
} from './scene-transitions-field.styled';

export type SceneTransitionsFieldProps = {
  value: readonly SceneTransitionDraft[];
  onChange: (change: (current: readonly SceneTransitionDraft[]) => SceneTransitionDraft[]) => void;
  scenes: readonly ArticleListItem[];
  onCreate?: (name: string, assign: (id: string) => void) => void;
};

export function SceneTransitionsField({ value, onChange, scenes, onCreate }: SceneTransitionsFieldProps) {
  const { t } = useLingui();
  const addButton = useRef<HTMLButtonElement>(null);
  const title = t`What happens next?`;
  const patch = (key: number, change: Partial<SceneTransitionDraft>) =>
    onChange((current) => current.map((draft) => (draft.key === key ? { ...draft, ...change } : draft)));

  return (
    <SceneTransitionsRoot aria-label={title}>
      <Heading level={3} size={HeadingSize.Small}>
        {title}
      </Heading>
      {value.length > 0 && (
        <SceneTransitionItems>
          {value.map((draft, index) => {
            const position = index + 1;
            const taken = new Set(value.filter((other) => other.key !== draft.key).map((other) => other.targetId));

            return (
              <SceneTransitionItem key={draft.key}>
                <SceneTransitionRow>
                  <ArticleReferenceField
                    aria-label={t`Next scene ${position}`}
                    value={draft.targetId}
                    onChange={(targetId) => patch(draft.key, { targetId })}
                    candidates={scenes.filter((scene) => !taken.has(scene.id))}
                    createCategory={ArticleCategory.Scene}
                    onCreate={onCreate && ((name) => onCreate(name, (targetId) => patch(draft.key, { targetId })))}
                  />
                  <IconButton
                    size={ControlSize.Small}
                    label={t`Remove next scene ${position}`}
                    icon={<Trash2 aria-hidden />}
                    onClick={() => {
                      onChange((current) => current.filter((other) => other.key !== draft.key));
                      addButton.current?.focus();
                    }}
                  />
                </SceneTransitionRow>
                <Input
                  aria-label={t`Condition for next scene ${position}`}
                  placeholder={t`When? e.g. if they follow the messenger`}
                  value={draft.condition}
                  maxLength={conditionMaxLength}
                  onChange={(event) => patch(draft.key, { condition: event.target.value })}
                />
              </SceneTransitionItem>
            );
          })}
        </SceneTransitionItems>
      )}
      <Button
        ref={addButton}
        size={ControlSize.Small}
        iconStart={<Plus aria-hidden />}
        onClick={() =>
          onChange((current) => [
            ...current,
            { key: Math.max(-1, ...current.map((draft) => draft.key)) + 1, targetId: null, condition: '' },
          ])
        }
      >
        {t`Add next scene`}
      </Button>
    </SceneTransitionsRoot>
  );
}
