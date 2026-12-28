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
  scenes: readonly { readonly id: string; readonly name: string }[];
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
                  onRemove: () =>
                    void changeWithUndo(
                      t`Removed the scene ${name}`,
                      () => set(articleId, false),
                      () => set(articleId, true),
                    ),
                }}
              />
            ))}
          </LinkedItems>
        )}
        <Combobox
          aria-label={t`Add a scene`}
          options={others.map((scene) => ({ value: scene.id, label: scene.name }))}
          value={null}
          onValueChange={(sceneId) => void set(sceneId, true).catch(showError)}
          placeholder={t`Add a scene`}
          searchPlaceholder={t`Search scenes`}
          emptyText={t`No scene found`}
        />
      </Field>
    </EncounterLinkField>
  );
}
