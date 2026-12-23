import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import type { Statblock } from '@lorewyrm/plugin-api';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { campaignStatblocksPath } from '../routing/app-path';
import { listSearchSchema, urlSearchOf, useUrlState } from '../routing/url-state';
import type { statblockDocument_statblock$key } from './__generated__/statblockDocument_statblock.graphql';
import { StatblockCard } from './statblock-card';
import { StatblockEditor } from './statblock-editor';
import { useDeleteStatblockMutation } from './use-delete-statblock-mutation';
import { useRestoreStatblockMutation } from './use-restore-statblock-mutation';

export type StatblockDocumentProps = {
  statblock: statblockDocument_statblock$key;
  definition: Statblock;
  pluginId: string;
  onChanged: () => void;
};

export function StatblockDocument({
  statblock: statblockKey,
  definition,
  pluginId,
  onChanged,
}: StatblockDocumentProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const [listSearch] = useUrlState(listSearchSchema);
  const [isEditing, setIsEditing] = useState(false);
  const deleteStatblock = useDeleteStatblockMutation();
  const restoreStatblock = useRestoreStatblockMutation();
  const statblock = useFragment(
    graphql`
      fragment statblockDocument_statblock on Statblock {
        id
        campaignId
        name
        data
        notes
        stateVersion
        copiedFromEntryId
        baseEntryId
        baseStatblockId
        view(locale: $locale) {
          data
          baseData
          baseName
          isBaseAvailable
          summary
        }
        ...statblockReading_statblock
      }
    `,
    statblockKey,
  );

  const remove = async () => {
    const { id, campaignId, name } = statblock;
    try {
      await deleteStatblock.execute({ id });
      onChanged();
      void navigate(campaignStatblocksPath(campaignId, undefined, urlSearchOf(listSearchSchema, listSearch)));
      showUndo({
        title: t`${name} deleted`,
        onUndo: () =>
          void restoreStatblock
            .execute({ id, locale })
            .then(() => {
              onChanged();
              void navigate(campaignStatblocksPath(campaignId, id));
            })
            .catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  if (isEditing) {
    return (
      <LinkScope self={{ kind: LinkKind.Statblock, id: statblock.id }}>
        <StatblockEditor
          statblock={statblock}
          definition={definition}
          pluginId={pluginId}
          onCancel={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false);
            onChanged();
          }}
        />
      </LinkScope>
    );
  }

  return (
    <StatblockCard
      statblock={statblock}
      pluginId={pluginId}
      isDeleting={deleteStatblock.isProcessing}
      onEdit={() => setIsEditing(true)}
      onDelete={() => void remove()}
    />
  );
}
