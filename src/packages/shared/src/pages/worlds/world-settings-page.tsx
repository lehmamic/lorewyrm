import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { graphql } from 'react-relay';
import { useNavigate, useParams } from 'react-router';

import {
  Button,
  ButtonVariant,
  ContentWidth,
  Field,
  Input,
  SettingRow,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  SettingsSectionTone,
} from '@lorewyrm/design-system';

import { useSavedDraft } from '../../app-steering/use-saved-draft';
import { appearanceDraftOf, toAppearanceInput } from '../../appearance/appearance-draft';
import { AppearanceFields } from '../../appearance/appearance-fields';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useUndoToast } from '../../feedback/use-undo-toast';
import { MarkdownInput } from '../../markdown/markdown-input';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath, worldPath } from '../../routing/app-path';
import { useChangeWorldAppearanceMutation } from '../../worlds/use-change-world-appearance-mutation';
import { useDeleteWorldMutation } from '../../worlds/use-delete-world-mutation';
import { useRestoreWorldMutation } from '../../worlds/use-restore-world-mutation';
import { useUpdateWorldMutation } from '../../worlds/use-update-world-mutation';
import { WorldDraftKind } from '../../worlds/world-draft';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { worldSettingsPageQuery } from './__generated__/worldSettingsPageQuery.graphql';

type WorldData = NonNullable<worldSettingsPageQuery['response']['world']>;

function GeneralSection({ world }: { world: WorldData }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const update = useUpdateWorldMutation();
  const [{ name, description, settingNotes }, setDraft, markSaved] = useSavedDraft({
    name: world.name,
    description: world.description ?? '',
    settingNotes: world.settingNotes ?? '',
  });
  const isSetting = world.kind === WorldDraftKind.OfficialSetting;

  const save = () =>
    update
      .execute({
        id: world.id,
        name,
        description: description.trim() || null,
        settingNotes: isSetting ? settingNotes.trim() || null : null,
      })
      .then(markSaved)
      .catch(showError);

  return (
    <SettingsSection title={t`General`}>
      <SettingsSectionBody>
        <Field label={t`Name`} required>
          <Input
            value={name}
            maxLength={120}
            onChange={({ target }) => setDraft((draft) => ({ ...draft, name: target.value }))}
          />
        </Field>
        <Field label={t`Description`}>
          <MarkdownInput
            value={description}
            minRows={3}
            onChange={(next) => setDraft((draft) => ({ ...draft, description: next }))}
          />
        </Field>
        {isSetting && (
          <Field label={t`Setting notes`} description={t`How you play this setting: changes, house rules, focus.`}>
            <MarkdownInput
              value={settingNotes}
              minRows={3}
              onChange={(next) => setDraft((draft) => ({ ...draft, settingNotes: next }))}
            />
          </Field>
        )}
      </SettingsSectionBody>
      <SettingsSectionFooter>
        <Button
          variant={ButtonVariant.Primary}
          disabled={!name.trim()}
          isLoading={update.isProcessing}
          onClick={() => void save()}
        >
          {t`Save`}
        </Button>
      </SettingsSectionFooter>
    </SettingsSection>
  );
}

function AppearanceSection({ world }: { world: WorldData }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const change = useChangeWorldAppearanceMutation();
  const [appearance, setAppearance, markSaved] = useSavedDraft(appearanceDraftOf(world.appearance));

  return (
    <SettingsSection title={t`Appearance`} description={t`Colour and cover image, changeable at any time.`}>
      <SettingsSectionBody>
        <AppearanceFields value={appearance} onChange={setAppearance} />
      </SettingsSectionBody>
      <SettingsSectionFooter>
        <Button
          variant={ButtonVariant.Primary}
          isLoading={change.isProcessing}
          onClick={() =>
            void change
              .execute({ id: world.id, appearance: toAppearanceInput(appearance) })
              .then(markSaved)
              .catch(showError)
          }
        >
          {t`Save appearance`}
        </Button>
      </SettingsSectionFooter>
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
    <SettingsSection title={t`Danger zone`} tone={SettingsSectionTone.Danger}>
      <SettingRow
        label={t`Delete this world`}
        hint={
          hasCampaigns ? t`Move or delete its campaigns first.` : t`Removes the world. You can undo it right after.`
        }
      >
        <Button
          variant={ButtonVariant.Destructive}
          iconStart={<Trash2 aria-hidden />}
          disabled={hasCampaigns}
          isLoading={remove.isProcessing}
          onClick={() => void deleteWorld()}
        >
          {t`Delete world`}
        </Button>
      </SettingRow>
    </SettingsSection>
  );
}

function WorldSettings({ worldId }: { worldId: string }) {
  const { t } = useLingui();
  const data = useRevisitedQuery<worldSettingsPageQuery>(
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
  );

  if (!data.world || !data.world.viewerCanEdit) {
    return <ResourceNotFound backTo={AppPath.Worlds} backLabel={t`Back to the worlds`} />;
  }

  const world = data.world;
  const name = world.name;

  return (
    <Page width={ContentWidth.Form} title={t`Settings of ${name}`}>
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
