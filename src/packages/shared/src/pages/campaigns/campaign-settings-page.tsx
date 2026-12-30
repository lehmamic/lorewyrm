import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { graphql } from 'react-relay';
import { useNavigate, useParams } from 'react-router';

import {
  Button,
  ButtonVariant,
  ContentWidth,
  SettingRow,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  SettingsSectionTone,
} from '@lorewyrm/design-system';

import { useSavedDraft } from '../../app-steering/use-saved-draft';
import { appearanceDraftOf, toAppearanceInput } from '../../appearance/appearance-draft';
import { AppearanceFields } from '../../appearance/appearance-fields';
import { CampaignBooksSection } from '../../books/campaign-books-section';
import { type CampaignBasicsDraft, isCampaignBasicsValid } from '../../campaigns/campaign-basics-draft';
import { CampaignBasicsFields } from '../../campaigns/campaign-basics-fields';
import { partyDraftOf, toPartyInput } from '../../campaigns/party-draft';
import { PartyEditor } from '../../campaigns/party-editor';
import { isRhythmValid, rhythmDraftOf, toRhythmInput } from '../../campaigns/rhythm-draft';
import { RhythmEditor } from '../../campaigns/rhythm-editor';
import { RuleOptionsSection } from '../../campaigns/rule-options-section';
import { RuleSystemUpgradeSection } from '../../campaigns/rule-system-upgrade-section';
import type { CampaignKind } from '../../campaigns/use-campaign-labels';
import { useChangeCampaignAppearanceMutation } from '../../campaigns/use-change-campaign-appearance-mutation';
import { useChangeCampaignPartyMutation } from '../../campaigns/use-change-campaign-party-mutation';
import { useChangeCampaignRhythmMutation } from '../../campaigns/use-change-campaign-rhythm-mutation';
import { useDeleteCampaignMutation } from '../../campaigns/use-delete-campaign-mutation';
import { useRestoreCampaignMutation } from '../../campaigns/use-restore-campaign-mutation';
import { useUpdateCampaignBasicsMutation } from '../../campaigns/use-update-campaign-basics-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useUndoToast } from '../../feedback/use-undo-toast';
import { useRefreshLinks } from '../../links/link-index-context';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath, campaignPath } from '../../routing/app-path';
import { WorldDraftKind } from '../../worlds/world-draft';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignSettingsPageQuery } from './__generated__/campaignSettingsPageQuery.graphql';

type SettingsData = campaignSettingsPageQuery['response'];
type CampaignData = NonNullable<SettingsData['campaign']>;

function BasicsSection({
  campaign,
  ruleSystems,
}: {
  campaign: CampaignData;
  ruleSystems: SettingsData['ruleSystems'];
}) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const refreshLinks = useRefreshLinks();
  const update = useUpdateCampaignBasicsMutation();
  const [draft, setDraft, markSaved] = useSavedDraft<Omit<CampaignBasicsDraft, 'appearance'>>({
    kind: campaign.kind as CampaignKind,
    name: campaign.name,
    pitch: campaign.pitch ?? '',
    ruleSystemId: campaign.ruleSystem.id,
    startLevel: campaign.startLevel,
  });
  const basics: CampaignBasicsDraft = { ...draft, appearance: appearanceDraftOf(campaign.appearance) };
  const isLocked = campaign.world.kind === WorldDraftKind.OfficialSetting;
  const worldName = campaign.world.name;

  const save = () =>
    update
      .execute({
        input: {
          id: campaign.id,
          kind: basics.kind,
          name: basics.name,
          pitch: basics.pitch.trim() || null,
          ruleSystemId: basics.ruleSystemId,
          startLevel: basics.startLevel ?? 1,
        },
      })
      .then(() => {
        markSaved();
        refreshLinks();
      })
      .catch(showError);

  return (
    <SettingsSection title={t`Basics`}>
      <SettingsSectionBody>
        <CampaignBasicsFields
          value={basics}
          onChange={({ appearance: _, ...changed }) => setDraft(changed)}
          ruleSystems={ruleSystems}
          lockedRuleSystemHint={isLocked ? t`Fixed by the official setting ${worldName}.` : null}
        />
      </SettingsSectionBody>
      <SettingsSectionFooter>
        <Button
          variant={ButtonVariant.Primary}
          disabled={!isCampaignBasicsValid(basics)}
          isLoading={update.isProcessing}
          onClick={() => void save()}
        >
          {t`Save basics`}
        </Button>
      </SettingsSectionFooter>
    </SettingsSection>
  );
}

function PartySection({ campaign }: { campaign: CampaignData }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const change = useChangeCampaignPartyMutation();
  const [party, setParty, markSaved] = useSavedDraft(partyDraftOf(campaign.party));

  return (
    <SettingsSection title={t`Party`}>
      <SettingsSectionBody>
        <PartyEditor value={party} onChange={setParty} />
      </SettingsSectionBody>
      <SettingsSectionFooter>
        <Button
          variant={ButtonVariant.Primary}
          isLoading={change.isProcessing}
          onClick={() =>
            void change
              .execute({ id: campaign.id, party: toPartyInput(party) })
              .then(markSaved)
              .catch(showError)
          }
        >
          {t`Save party`}
        </Button>
      </SettingsSectionFooter>
    </SettingsSection>
  );
}

function RhythmSection({ campaign }: { campaign: CampaignData }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const change = useChangeCampaignRhythmMutation();
  const [rhythm, setRhythm, markSaved] = useSavedDraft(rhythmDraftOf(campaign.rhythm));

  return (
    <SettingsSection title={t`Rhythm`} description={t`When does the group usually play?`}>
      <SettingsSectionBody>
        <RhythmEditor value={rhythm} onChange={setRhythm} />
      </SettingsSectionBody>
      <SettingsSectionFooter>
        <Button
          variant={ButtonVariant.Primary}
          disabled={!isRhythmValid(rhythm)}
          isLoading={change.isProcessing}
          onClick={() =>
            void change
              .execute({ id: campaign.id, rhythm: toRhythmInput(rhythm) })
              .then(markSaved)
              .catch(showError)
          }
        >
          {t`Save rhythm`}
        </Button>
      </SettingsSectionFooter>
    </SettingsSection>
  );
}

function AppearanceSection({ campaign }: { campaign: CampaignData }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const change = useChangeCampaignAppearanceMutation();
  const [appearance, setAppearance, markSaved] = useSavedDraft(appearanceDraftOf(campaign.appearance));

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
              .execute({ id: campaign.id, appearance: toAppearanceInput(appearance) })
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

function DangerSection({ campaign }: { campaign: CampaignData }) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const remove = useDeleteCampaignMutation();
  const restore = useRestoreCampaignMutation();
  const name = campaign.name;

  const deleteCampaign = async () => {
    try {
      await remove.execute({ id: campaign.id });
      void navigate(AppPath.Campaigns);
      showUndo({
        title: t`Deleted ${name}`,
        onUndo: () =>
          void restore
            .execute({ id: campaign.id })
            .then(() => navigate(campaignPath(campaign.id)))
            .catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <SettingsSection title={t`Danger zone`} tone={SettingsSectionTone.Danger}>
      <SettingRow label={t`Delete this campaign`} hint={t`Removes the campaign. You can undo it right after.`}>
        <Button
          variant={ButtonVariant.Destructive}
          iconStart={<Trash2 aria-hidden />}
          isLoading={remove.isProcessing}
          onClick={() => void deleteCampaign()}
        >
          {t`Delete campaign`}
        </Button>
      </SettingRow>
    </SettingsSection>
  );
}

function CampaignSettings({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const data = useRevisitedQuery<campaignSettingsPageQuery>(
    graphql`
      query campaignSettingsPageQuery($id: ID!) {
        campaign(id: $id) {
          id
          name
          kind
          pitch
          startLevel
          viewerCanEdit
          viewerCanDelete
          ruleSystem {
            id
          }
          world {
            name
            kind
          }
          party {
            name
            plannedPlayers
          }
          rhythm {
            kind
            slots {
              day
              time
              weeks
            }
          }
          appearance {
            color
            coverImageId
          }
          rulePlugin {
            ...useRulePack_plugin
          }
          ruleOptions {
            optionId
            isEnabled
          }
          ...ruleSystemUpgradeSection_campaign
        }
        ruleSystems {
          id
          name
          status
          officialSettings
          maxStartLevel
        }
      }
    `,
    { id: campaignId },
  );

  if (!data.campaign || !data.campaign.viewerCanEdit) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  const campaign = data.campaign;
  const name = campaign.name;

  return (
    <Page width={ContentWidth.Form} title={t`Settings of ${name}`}>
      <RuleSystemUpgradeSection campaign={campaign} />
      <BasicsSection campaign={campaign} ruleSystems={data.ruleSystems} />
      <PartySection campaign={campaign} />
      <RhythmSection campaign={campaign} />
      <CampaignBooksSection key={campaign.ruleSystem.id} campaignId={campaign.id} />
      <RuleOptionsSection
        key={`rule-options-${campaign.ruleSystem.id}`}
        campaignId={campaign.id}
        plugin={campaign.rulePlugin}
        settings={campaign.ruleOptions}
      />
      <AppearanceSection campaign={campaign} />
      {campaign.viewerCanDelete && <DangerSection campaign={campaign} />}
    </Page>
  );
}

export function CampaignSettingsPage() {
  const { campaignId = '' } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignSettings key={campaignId} campaignId={campaignId} />
    </PageQueryBoundary>
  );
}
