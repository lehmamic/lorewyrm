import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';

import { AppThemeScope, Button, ButtonVariant } from '@lorewyrm/design-system';

import { unlistedAttribute } from '../app-steering/find-page-sections';
import type { SheetSectionLevel } from '../character-sheet/sheet-section';
import { AddSlot } from '../details/editable-text.styled';
import type { Drafts } from '../details/use-text-drafts';
import type { useSecretsGroup_character$data } from './__generated__/useSecretsGroup_character.graphql';
import { SecretAudience } from './secret-audience';
import { newSecretId, type SecretContent } from './secret-content';
import { SecretEditor } from './secret-editor';
import { SecretItems, SecretsRoot } from './secret-list.styled';
import { SecretRow } from './secret-row';
import { useCreateCharacterSecretMutation } from './use-create-character-secret-mutation';
import { useEditorFocus } from './use-editor-focus';

type SecretListProps = {
  characterId: string;
  secrets: useSecretsGroup_character$data['secrets'];
  editing: Drafts<SecretContent>;
  level: SheetSectionLevel;
  onAdd?: () => void;
};

export function SecretList({ characterId, secrets, editing, level, onAdd }: SecretListProps) {
  const { t } = useLingui();
  const { execute: create } = useCreateCharacterSecretMutation(characterId);
  const { trigger, editor } = useEditorFocus(editing, newSecretId);
  const draft = editing.drafts.get(newSecretId);

  return (
    <SecretsRoot {...{ [unlistedAttribute]: true }}>
      {secrets.length > 0 && (
        <SecretItems>
          {secrets.map((secret) => (
            <li key={secret.id}>
              <SecretRow characterId={characterId} secret={secret} editing={editing} level={level} />
            </li>
          ))}
        </SecretItems>
      )}
      {draft ? (
        <SecretEditor
          ref={editor}
          id={newSecretId}
          label={t`New secret`}
          content={draft.value}
          editing={editing}
          audience={<SecretAudience isReleased={false} viewerIsAuthor />}
          onSave={(content) => create({ input: { characterId, ...content } })}
        />
      ) : (
        onAdd && (
          <div ref={trigger}>
            <AddSlot>
              <AppThemeScope>
                <Button variant={ButtonVariant.Ghost} iconStart={<Plus aria-hidden />} onClick={onAdd}>
                  {t`Add secret`}
                </Button>
              </AppThemeScope>
            </AddSlot>
          </div>
        )
      )}
    </SecretsRoot>
  );
}
