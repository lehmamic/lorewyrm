import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { useId } from 'react';

import { AppThemeScope, Button, ControlSize, Heading, HeadingSize, IconButton } from '@lorewyrm/design-system';

import type { SheetSectionLevel } from '../character-sheet/sheet-section';
import { useFocusWhenRemoved } from '../character-sheet/use-focus-when-removed';
import type { Drafts } from '../details/use-text-drafts';
import { ChangePencil } from '../features/change-pencil';
import { PencilSlot } from '../features/feature-row.styled';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { MarkdownText } from '../markdown/markdown-text';
import type { useSecretsGroup_character$data } from './__generated__/useSecretsGroup_character.graphql';
import { SecretAudience } from './secret-audience';
import { isSameSecret, type SecretContent } from './secret-content';
import { SecretEditor } from './secret-editor';
import { SecretHead, SecretName, SecretRoot, SecretSharing, SecretText } from './secret-list.styled';
import { useChangeCharacterSecretMutation } from './use-change-character-secret-mutation';
import { useDeleteCharacterSecretMutation } from './use-delete-character-secret-mutation';
import { useEditorFocus } from './use-editor-focus';
import { useRefreshCharacterSecrets } from './use-refresh-character-secrets';
import { useRestoreCharacterSecretMutation } from './use-restore-character-secret-mutation';
import { useSetCharacterSecretReleaseMutation } from './use-set-character-secret-release-mutation';

const titleLevels = { 2: 3, 3: 4, 4: 5, 5: 6 } as const;
const textHeadings = {
  2: { h1: 'h4', h2: 'h5', h3: 'h6', h4: 'h6', h5: 'h6' },
  3: { h1: 'h5', h2: 'h6', h3: 'h6', h4: 'h6', h5: 'h6' },
  4: { h1: 'h6', h2: 'h6', h3: 'h6', h4: 'h6', h5: 'h6' },
  5: { h1: 'h6', h2: 'h6', h3: 'h6', h4: 'h6', h5: 'h6' },
} as const;

type SecretRowProps = {
  characterId: string;
  secret: useSecretsGroup_character$data['secrets'][number];
  editing: Drafts<SecretContent>;
  level: SheetSectionLevel;
};

export function SecretRow({ characterId, secret, editing, level }: SecretRowProps) {
  const { t } = useLingui();
  const nameId = useId();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const refresh = useRefreshCharacterSecrets();
  const { execute: change } = useChangeCharacterSecretMutation();
  const release = useSetCharacterSecretReleaseMutation();
  const deletion = useDeleteCharacterSecretMutation(characterId);
  const { execute: restore } = useRestoreCharacterSecretMutation();
  const { id, title, isReleased, viewerIsAuthor, viewerCanRelease } = secret;
  const root = useFocusWhenRemoved(deletion.isProcessing);
  const { trigger, editor } = useEditorFocus(editing, id);
  const stored: SecretContent = { title, text: secret.text ?? '' };
  const draft = editing.drafts.get(id);
  const audience = <SecretAudience isReleased={isReleased} viewerIsAuthor={viewerIsAuthor} />;

  const share = () => {
    if (!release.isProcessing) {
      release.execute({ input: { id, isReleased: !isReleased } }).catch(showError);
    }
  };

  // The list is loaded again, so that the secret comes back to its place
  const undo = async () => {
    await restore({ input: { id } });
    refresh(characterId);
  };

  const remove = async () => {
    try {
      await deletion.execute({ input: { id } });
      showUndo({ title: t`Deleted the secret`, onUndo: () => void undo().catch(showError) });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <SecretRoot ref={root}>
      {draft ? (
        <SecretEditor
          ref={editor}
          id={id}
          label={t`Change ${title}`}
          content={draft.value}
          editing={editing}
          audience={audience}
          onSave={async (next) => {
            if (!isSameSecret(next, stored)) {
              await change({ input: { id, ...next } });
            }
          }}
        />
      ) : (
        <>
          <SecretHead>
            <SecretName ref={trigger}>
              <Heading level={titleLevels[level]} size={HeadingSize.Small} id={nameId}>
                {title}
              </Heading>
              {viewerIsAuthor && (
                <AppThemeScope>
                  <ChangePencil name={title} onClick={() => editing.edit(id, stored)} />
                  <PencilSlot>
                    <IconButton
                      label={t`Delete ${title}`}
                      icon={<Trash2 aria-hidden />}
                      disabled={deletion.isProcessing}
                      onClick={() => void remove()}
                    />
                  </PencilSlot>
                </AppThemeScope>
              )}
            </SecretName>
            <SecretSharing>
              {audience}
              {viewerIsAuthor && (viewerCanRelease || isReleased) && (
                <AppThemeScope>
                  <Button
                    size={ControlSize.Small}
                    aria-describedby={nameId}
                    aria-disabled={release.isProcessing || undefined}
                    onClick={share}
                  >
                    {isReleased ? t`Stop sharing` : t`Share with the game master`}
                  </Button>
                </AppThemeScope>
              )}
            </SecretSharing>
          </SecretHead>
          {stored.text.trim() && (
            <SecretText>
              <MarkdownText components={textHeadings[level]}>{stored.text}</MarkdownText>
            </SecretText>
          )}
        </>
      )}
    </SecretRoot>
  );
}
