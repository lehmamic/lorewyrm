import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import { ControlSize, Heading, HeadingSize, IconButton, Switch } from '@lorewyrm/design-system';

import { ArticleCategory } from '../articles/article-category';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { EncounterHazards } from '../hazards/encounter-hazards';
import { useLocale } from '../i18n/locale-provider';
import { useNpcChoices } from '../npcs/use-npc-choices';
import { campaignEncountersPath } from '../routing/app-path';
import { urlSearchOf, useUrlState } from '../routing/url-state';
import { EditableTitle } from '../titles/editable-title';
import type { encounterBuilder_campaign$key } from './__generated__/encounterBuilder_campaign.graphql';
import type { encounterBuilder_encounter$key } from './__generated__/encounterBuilder_encounter.graphql';
import {
  EncounterHeader,
  EncounterHeaderActions,
  EncounterLinks,
  EncounterRoot,
  EncounterSection,
} from './encounter-builder.styled';
import { EncounterCombatants } from './encounter-combatants';
import { EncounterDifficulty } from './encounter-difficulty';
import { encounterListSchema } from './encounter-list-schema';
import { EncounterParty } from './encounter-party';
import { EncounterScenesField } from './encounter-scenes-field';
import { EncounterSessionField } from './encounter-session-field';
import { useDeleteEncounterMutation } from './use-delete-encounter-mutation';
import { useRenameEncounterMutation } from './use-rename-encounter-mutation';
import { useRestoreEncounterMutation } from './use-restore-encounter-mutation';
import { useSetEncounterPlayedMutation } from './use-set-encounter-played-mutation';

export type EncounterBuilderProps = {
  encounter: encounterBuilder_encounter$key;
  campaign: encounterBuilder_campaign$key;
};

export function EncounterBuilder({ encounter: encounterRef, campaign: campaignRef }: EncounterBuilderProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const renaming = useRenameEncounterMutation();
  const restoring = useRestoreEncounterMutation();
  const marking = useSetEncounterPlayedMutation();
  const [listState] = useUrlState(encounterListSchema);
  const listSearch = urlSearchOf(encounterListSchema, listState);
  const encounter = useFragment(
    graphql`
      fragment encounterBuilder_encounter on Encounter {
        id
        title
        isPlayed
        session {
          sessionId
          title
        }
        ...encounterScenesField_encounter
        ...encounterDifficulty_encounter
        ...encounterParty_encounter
        ...encounterCombatants_encounter
        ...encounterHazards_encounter
      }
    `,
    encounterRef,
  );
  const campaign = useFragment(
    graphql`
      fragment encounterBuilder_campaign on Campaign {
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
  const { id, title, isPlayed, session } = encounter;
  const deletion = useDeleteEncounterMutation(campaign.id, id);
  const scenes = campaign.articles
    .filter((article) => article.category === ArticleCategory.Scene)
    .map(({ articleId, name, searchTexts }) => ({ id: articleId, name, searchTexts }));

  const restore = () =>
    restoring
      .execute({ input: { id }, locale })
      .then(() => navigate(campaignEncountersPath(campaign.id, id, listSearch)))
      .catch(showError);

  const remove = async () => {
    try {
      await deletion.execute({ input: { id } });
      void navigate(campaignEncountersPath(campaign.id, undefined, listSearch));
      showUndo({ title: t`Deleted ${title}`, onUndo: () => void restore() });
    } catch (error) {
      showError(error);
    }
  };

  return (
    <EncounterRoot aria-label={title}>
      <EncounterHeader>
        <EditableTitle
          title={title}
          canEdit
          onSave={(next) => void renaming.execute({ input: { id, title: next }, locale }).catch(showError)}
        />
        <EncounterHeaderActions>
          <Switch
            size={ControlSize.Small}
            label={t`Played`}
            checked={isPlayed}
            disabled={marking.isProcessing}
            onCheckedChange={(checked) =>
              void marking.execute({ input: { id, isPlayed: checked }, locale }).catch(showError)
            }
          />
          <IconButton
            label={t`Delete ${title}`}
            icon={<Trash2 aria-hidden />}
            disabled={deletion.isProcessing}
            onClick={() => void remove()}
          />
        </EncounterHeaderActions>
      </EncounterHeader>
      <EncounterDifficulty encounter={encounter} />
      <EncounterParty encounter={encounter} />
      <EncounterCombatants encounter={encounter} campaign={campaign} npcs={npcs} />
      <EncounterHazards encounter={encounter} campaign={campaign} />
      <EncounterSection aria-labelledby="links-heading">
        <Heading level={3} size={HeadingSize.Small} id="links-heading">
          {t`Scenes and session`}
        </Heading>
        <EncounterLinks>
          <EncounterScenesField campaignId={campaign.id} encounter={encounter} scenes={scenes} />
          <EncounterSessionField
            campaignId={campaign.id}
            encounterId={id}
            sessions={campaign.sessions}
            session={session ?? null}
          />
        </EncounterLinks>
      </EncounterSection>
    </EncounterRoot>
  );
}
