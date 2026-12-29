import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { Combobox, Field } from '@lorewyrm/design-system';

import { useChangeWithUndo } from '../feedback/use-change-with-undo';
import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { linkedRootProps, LinkedRow } from '../lists/linked-list';
import { LinkedItems } from '../lists/linked-list.styled';
import { campaignArticlesPath } from '../routing/app-path';
import type { encounterScenesField_encounter$key } from './__generated__/encounterScenesField_encounter.graphql';
import { EncounterLinkField } from './encounter-builder.styled';
import { useSetEncounterSceneMutation } from './use-set-encounter-scene-mutation';

export type EncounterScenesFieldProps = {
  campaignId: string;
  encounter: encounterScenesField_encounter$key;
  scenes: readonly { readonly id: string; readonly name: string; readonly searchTexts: readonly string[] }[];
};

export function EncounterScenesField({ campaignId, encounter, scenes }: EncounterScenesFieldProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const changeWithUndo = useChangeWithUndo();
  const { execute } = useSetEncounterSceneMutation();
  const { id, scenes: linked } = useFragment(
    graphql`
      fragment encounterScenesField_encounter on Encounter {
        id
        scenes {
          articleId
          name
        }
      }
    `,
    encounter,
  );
  const set = (sceneId: string, isAssigned: boolean) => execute({ input: { id, sceneId, isAssigned }, locale });

  return (
    <EncounterScenesSelect
      campaignId={campaignId}
      scenes={scenes}
      linked={linked}
      onAdd={(sceneId) => void set(sceneId, true).catch(showError)}
      onRemove={({ articleId, name }) =>
        void changeWithUndo(
          t`Removed the scene ${name}`,
          () => set(articleId, false),
          () => set(articleId, true),
        )
      }
    />
  );
}

type LinkedScene = { readonly articleId: string; readonly name: string };

type EncounterScenesSelectProps = Omit<EncounterScenesFieldProps, 'encounter'> & {
  linked: readonly LinkedScene[];
  onAdd: (sceneId: string) => void;
  onRemove: (scene: LinkedScene) => void;
};

export function EncounterScenesSelect({ campaignId, scenes, linked, onAdd, onRemove }: EncounterScenesSelectProps) {
  const { t } = useLingui();
  const others = scenes.filter((scene) => !linked.some(({ articleId }) => articleId === scene.id));

  return (
    <EncounterLinkField {...linkedRootProps}>
      <Field label={t`Scenes`}>
        {linked.length > 0 && (
          <LinkedItems aria-label={t`Scenes`}>
            {linked.map(({ articleId, name }) => (
              <LinkedRow
                key={articleId}
                title={<Link to={campaignArticlesPath(campaignId, articleId)}>{name}</Link>}
                remove={{
                  label: t`Remove the scene ${name}`,
                  onRemove: () => onRemove({ articleId, name }),
                }}
              />
            ))}
          </LinkedItems>
        )}
        <Combobox
          aria-label={t`Add a scene`}
          options={others.map((scene) => ({ value: scene.id, label: scene.name, keywords: [...scene.searchTexts] }))}
          value={null}
          onValueChange={onAdd}
          placeholder={t`Add a scene`}
          searchPlaceholder={t`Search scenes`}
          emptyText={t`No scene found`}
        />
      </Field>
    </EncounterLinkField>
  );
}
