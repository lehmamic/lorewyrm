import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useNavigate, useParams } from 'react-router';

import { Button, ButtonVariant, Field, Input, SettingsSection, Textarea } from '@dm-tool/design-system';

import { appearanceDraftOf, toAppearanceInput } from '../../appearance/appearance-draft';
import { AppearanceFields } from '../../appearance/appearance-fields';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useUndoToast } from '../../feedback/use-undo-toast';
import { AppPath, worldPath } from '../../routing/app-path';
import { useChangeWorldAppearanceMutation } from '../../worlds/use-change-world-appearance-mutation';
import { useDeleteWorldMutation } from '../../worlds/use-delete-world-mutation';
import { useRestoreWorldMutation } from '../../worlds/use-restore-world-mutation';
import { useUpdateWorldMutation } from '../../worlds/use-update-world-mutation';
import { WorldDraftKind } from '../../worlds/world-draft';
import { FormActions, FormHint, FormStack } from '../form-actions.styled';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { worldSettingsPageQuery } from './__generated__/worldSettingsPageQuery.graphql';

type WorldData = NonNullable<worldSettingsPageQuery['response']['world']>;

function GeneralSection({ world }: { world: WorldData }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const update = useUpdateWorldMutation();
  const [name, setName] = useState(world.name);
  const [description, setDescription] = useState(world.description ?? '');
  const [settingNotes, setSettingNotes] = useState(world.settingNotes ?? '');
  const isSetting = world.kind === WorldDraftKind.OfficialSetting;

  const save = () =>
    update
      .execute({
        id: world.id,
        name,
        description: description.trim() || null,
        settingNotes: isSetting ? settingNotes.trim() || null : null,
      })
      .catch(showError);

  return (
    <SettingsSection title={t`General`}>
      <FormStack>
        <Field label={t`Name`} required>
          <Input value={name} maxLength={120} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label={t`Description`}>
          <Textarea
            value={description}
            autoResize
            minRows={3}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        {isSetting && (
          <Field label={t`Setting notes`} description={t`How you play this setting: changes, house rules, focus.`}>
            <Textarea
              value={settingNotes}
              autoResize
              minRows={3}
              onChange={(event) => setSettingNotes(event.target.value)}
            />
          </Field>
        )}
        <FormActions>
          <Button
            variant={ButtonVariant.Primary}
            disabled={!name.trim()}
            isLoading={update.isProcessing}
            onClick={() => void save()}
          >
            {t`Save`}
          </Button>
        </FormActions>
      </FormStack>
    </SettingsSection>
  );
}

function AppearanceSection({ world }: { world: WorldData }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const change = useChangeWorldAppearanceMutation();
  const [appearance, setAppearance] = useState(() => appearanceDraftOf(world.appearance));

  return (
    <SettingsSection title={t`Appearance`} description={t`Colour and cover image, changeable at any time.`}>
      <FormStack>
        <AppearanceFields value={appearance} onChange={setAppearance} />
        <FormActions>
          <Button
            variant={ButtonVariant.Primary}
            isLoading={change.isProcessing}
            onClick={() =>
              void change.execute({ id: world.id, appearance: toAppearanceInput(appearance) }).catch(showError)
            }
          >
            {t`Save appearance`}
          </Button>
        </FormActions>
      </FormStack>
    </SettingsSection>
  );
}

function DangerSection({ world }: { world: WorldData }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const remove = useDeleteWorldMutation();
  const restore = useRestoreWorldMutation();
  const hasCampaigns = world.campaigns.length > 0;
  const name = world.name;

  const deleteWorld = async () => {
    try {
      await remove.execute({ id: world.id });
      void navigate(AppPath.Worlds);
      showUndo({
        title: t`Deleted ${name}`,
        onUndo: () =>
          void restore
            .execute({ id: world.id })
            .then(() => navigate(worldPath(world.id)))
            .catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <SettingsSection title={t`Danger zone`}>
      <FormStack>
        {hasCampaigns && <FormHint>{t`Move or delete its campaigns first.`}</FormHint>}
        <FormActions>
          <Button
            variant={ButtonVariant.Destructive}
            iconStart={<Trash2 aria-hidden />}
            disabled={hasCampaigns}
            isLoading={remove.isProcessing}
            onClick={() => void deleteWorld()}
          >
            {t`Delete world`}
          </Button>
        </FormActions>
      </FormStack>
    </SettingsSection>
  );
}

function WorldSettings({ worldId }: { worldId: string }) {
  const { t } = useLingui();
  const data = useLazyLoadQuery<worldSettingsPageQuery>(
    graphql`
      query worldSettingsPageQuery($id: ID!) {
        world(id: $id) {
          id
          name
          kind
          description
          settingNotes
          viewerCanEdit
          viewerCanDelete
          appearance {
            color
            coverImageId
          }
          campaigns {
            id
          }
        }
      }
    `,
    { id: worldId },
    { fetchPolicy: 'store-and-network' },
  );

  if (!data.world || !data.world.viewerCanEdit) {
    return <ResourceNotFound backTo={AppPath.Worlds} backLabel={t`Back to the worlds`} />;
  }

  const world = data.world;
  const name = world.name;

  return (
    <Page title={t`Settings of ${name}`}>
      <GeneralSection world={world} />
      <AppearanceSection world={world} />
      {world.viewerCanDelete && <DangerSection world={world} />}
    </Page>
  );
}

export function WorldSettingsPage() {
  const { worldId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <WorldSettings key={worldId} worldId={worldId} />
    </PageQueryBoundary>
  );
}
