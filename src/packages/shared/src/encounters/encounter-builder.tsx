import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { useNavigate } from 'react-router';

import { ControlSize, IconButton, Switch } from '@lorewyrm/design-system';

import { ArticleCategory } from '../articles/article-category';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { campaignArticlesPath, campaignEncountersPath, campaignSessionsPath } from '../routing/app-path';
import { urlSearchOf, useUrlState } from '../routing/url-state';
import { EditableTitle } from '../titles/editable-title';
import type { encounterBuilder_campaign$key } from './__generated__/encounterBuilder_campaign.graphql';
import type { encounterBuilder_encounter$key } from './__generated__/encounterBuilder_encounter.graphql';
import {
  EncounterColumn,
  EncounterColumns,
  EncounterHeader,
  EncounterHeaderActions,
  EncounterLinks,
  EncounterRoot,
} from './encounter-builder.styled';
import { EncounterCombatants } from './encounter-combatants';
import { EncounterDifficulty } from './encounter-difficulty';
import { EncounterLinkKind } from './encounter-link';
import { EncounterLinkField } from './encounter-link-field';
import { encounterListSchema } from './encounter-list-schema';
import { EncounterParty } from './encounter-party';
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
        scene {
          articleId
          name
        }
        session {
          sessionId
          title
        }
        ...encounterDifficulty_encounter
        ...encounterParty_encounter
        ...encounterCombatants_encounter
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
          category
        }
        sessions {
          id
          title
        }
        ...encounterCombatants_campaign
      }
    `,
    campaignRef,
  );
  const { id, title, isPlayed, scene, session } = encounter;
  const deletion = useDeleteEncounterMutation(campaign.id, id);
  const articlesOf = (category: ArticleCategory) =>
    campaign.articles
      .filter((article) => article.category === category)
      .map((article) => ({ id: article.articleId, name: article.name }));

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
      <EncounterLinks>
        <EncounterLinkField
          encounterId={id}
          kind={EncounterLinkKind.Scene}
          label={t`Scene`}
          noneLabel={t`No scene`}
          searchLabel={t`Search scenes`}
          emptyText={t`No scene found`}
          targets={articlesOf(ArticleCategory.Scene)}
          value={
            scene
              ? {
                  id: scene.articleId,
                  path: campaignArticlesPath(campaign.id, scene.articleId),
                  openLabel: t`Open ${scene.name}`,
                }
              : null
          }
        />
        <EncounterLinkField
          encounterId={id}
          kind={EncounterLinkKind.Session}
          label={t`Session`}
          noneLabel={t`No session`}
          searchLabel={t`Search sessions`}
          emptyText={t`No session found`}
          targets={campaign.sessions.map((candidate) => ({ id: candidate.id, name: candidate.title }))}
          value={
            session
              ? {
                  id: session.sessionId,
                  path: campaignSessionsPath(campaign.id, session.sessionId),
                  openLabel: t`Open ${session.title}`,
                }
              : null
          }
        />
      </EncounterLinks>
      <EncounterColumns>
        <EncounterColumn>
          <EncounterDifficulty encounter={encounter} />
          <EncounterParty encounter={encounter} />
        </EncounterColumn>
        <EncounterCombatants encounter={encounter} campaign={campaign} npcs={articlesOf(ArticleCategory.Person)} />
      </EncounterColumns>
    </EncounterRoot>
  );
}
