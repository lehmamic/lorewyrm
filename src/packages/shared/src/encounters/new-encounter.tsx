import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import { Field, Heading, Input } from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { ArticleCategory } from '../articles/article-category';
import { CharacterStatus } from '../characters/character-status';
import { useErrorToast } from '../feedback/use-error-toast';
import { EncounterHazardsFields } from '../hazards/encounter-hazards';
import { type HazardRow, partyLevels } from '../hazards/hazard-row';
import { useLocale } from '../i18n/locale-provider';
import { NewEntryActions } from '../new-entry/new-entry-actions';
import { useOpenCreatedEntry } from '../new-entry/new-entry-form';
import { NewEntryFacts, NewEntryFields, NewEntryRoot } from '../new-entry/new-entry-form.styled';
import { newEntrySchema } from '../new-entry/new-entry-url';
import { useNpcChoices } from '../npcs/use-npc-choices';
import { useFreshQuery } from '../relay/use-fresh-query';
import { campaignArticlesPath, campaignEncountersPath, campaignSessionsPath } from '../routing/app-path';
import { urlSearchOf, useUrlState } from '../routing/url-state';
import { maxTitleLength } from '../titles/editable-title';
import { nextTitleNumber } from '../titles/next-title-number';
import type { newEncounter_campaign$key } from './__generated__/newEncounter_campaign.graphql';
import type { newEncounterQuery } from './__generated__/newEncounterQuery.graphql';
import { combatantInputOf, type CombatantRow } from './combatant-row';
import { EncounterColumns } from './encounter-builder.styled';
import { EncounterCombatantsFields } from './encounter-combatants';
import { encounterListSchema } from './encounter-list-schema';
import { EncounterPartyFields, type Participants } from './encounter-party';
import { EncounterScenesSelect } from './encounter-scenes-field';
import { EncounterSessionSelect } from './encounter-session-field';
import { useCreateEncounterMutation } from './use-create-encounter-mutation';

type EncounterDraft = {
  title: string;
  sceneIds: readonly string[];
  sessionId: string | null;
  combatants: readonly CombatantRow[];
  participantIds: Participants;
  hazards: readonly HazardRow[];
};

export function NewEncounter({ campaign: campaignRef }: { campaign: newEncounter_campaign$key }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const openCreated = useOpenCreatedEntry();
  const { execute, isProcessing } = useCreateEncounterMutation();
  const [start] = useUrlState(newEntrySchema);
  const [listState] = useUrlState(encounterListSchema);
  const listSearch = urlSearchOf(encounterListSchema, listState);
  const campaign = useFragment(
    graphql`
      fragment newEncounter_campaign on Campaign {
        id
        articles {
          articleId
          name
          searchTexts
          category
        }
        sessions {
          id
          title
        }
        ...encounterCombatants_campaign
        ...encounterHazards_campaign
        ...useNpcChoices_campaign
      }
    `,
    campaignRef,
  );
  const npcs = useNpcChoices(campaign);
  const fresh = useFreshQuery<newEncounterQuery>(
    graphql`
      query newEncounterQuery($id: ID!) {
        campaign(id: $id) {
          encounters {
            id
            title
          }
        }
        newEncounterParty(campaignId: $id) {
          characterId
          name
          level
          status
        }
      }
    `,
    { id: campaign.id },
  );
  const scenes = campaign.articles
    .filter(({ category }) => category === ArticleCategory.Scene)
    .map(({ articleId, name, searchTexts }) => ({ id: articleId, name, searchTexts }));
  const startScene = scenes.find(({ id }) => id === start.sceneId);
  const startSession = campaign.sessions.find(({ id }) => id === start.sessionId);
  const [initial] = useState((): EncounterDraft => {
    const titleOf = (number: number) => t`Encounter ${number}`;
    const titles = fresh.campaign?.encounters.map(({ title }) => title) ?? [];

    return {
      title: titleOf(nextTitleNumber(titles, titleOf)),
      sceneIds: startScene ? [startScene.id] : [],
      sessionId: startSession?.id ?? null,
      combatants: [],
      participantIds: null,
      hazards: [],
    };
  });
  const [draft, setDraft] = useState(initial);
  const set = (patch: Partial<EncounterDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const heading = t`New encounter`;

  useAnnounceUnsavedInput(JSON.stringify(draft) !== JSON.stringify(initial));

  const create = async (event: FormEvent) => {
    event.preventDefault();

    try {
      const response = await execute({
        input: {
          campaignId: campaign.id,
          title: draft.title,
          sceneIds: draft.sceneIds,
          sessionId: draft.sessionId,
          combatants: draft.combatants.map(combatantInputOf),
          participantIds: draft.participantIds,
          hazards: [...draft.hazards],
        },
        locale,
      });
      openCreated(campaignEncountersPath(campaign.id, response.createEncounter.encounter!.id));
    } catch (error) {
      showError(error);
    }
  };

  const cancel = () => {
    const origin = startScene
      ? campaignArticlesPath(campaign.id, startScene.id)
      : startSession && campaignSessionsPath(campaign.id, startSession.id);

    void navigate(origin ?? campaignEncountersPath(campaign.id, undefined, listSearch));
  };

  return (
    <NewEntryRoot>
      <Heading level={2}>{heading}</Heading>
      <NewEntryFields aria-label={heading} onSubmit={(event) => void create(event)}>
        <NewEntryFacts>
          <Field label={t`Title`} required>
            <Input
              value={draft.title}
              onChange={(event) => set({ title: event.target.value })}
              maxLength={maxTitleLength}
              required
              autoFocus
            />
          </Field>
          <EncounterScenesSelect
            campaignId={campaign.id}
            scenes={scenes}
            linked={draft.sceneIds.flatMap((sceneId) =>
              scenes.filter(({ id }) => id === sceneId).map(({ id, name }) => ({ articleId: id, name })),
            )}
            onAdd={(sceneId) => set({ sceneIds: [...draft.sceneIds, sceneId] })}
            onRemove={({ articleId }) => set({ sceneIds: draft.sceneIds.filter((id) => id !== articleId) })}
          />
          <EncounterSessionSelect
            sessions={campaign.sessions}
            sessionId={draft.sessionId}
            onChange={(sessionId) => set({ sessionId })}
          />
        </NewEntryFacts>
        <EncounterColumns>
          <EncounterPartyFields
            party={fresh.newEncounterParty}
            chosen={draft.participantIds}
            change={(update) => setDraft((current) => ({ ...current, participantIds: update(current.participantIds) }))}
          />
          <EncounterCombatantsFields
            campaign={campaign}
            npcs={npcs}
            rows={draft.combatants}
            change={(update) => setDraft((current) => ({ ...current, combatants: update(current.combatants) }))}
          />
        </EncounterColumns>
        <EncounterHazardsFields
          campaign={campaign}
          rows={draft.hazards}
          change={(update) => setDraft((current) => ({ ...current, hazards: update(current.hazards) }))}
          party={partyLevels(
            fresh.newEncounterParty.filter(({ characterId, status }) =>
              draft.participantIds === null
                ? status === CharacterStatus.Active
                : draft.participantIds.includes(characterId),
            ),
          )}
        />
        <NewEntryActions isProcessing={isProcessing} onCancel={cancel} />
      </NewEntryFields>
    </NewEntryRoot>
  );
}
