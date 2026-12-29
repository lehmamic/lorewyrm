import { useLingui } from '@lingui/react/macro';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, useFragment, useRelayEnvironment } from 'react-relay';
import { Link } from 'react-router';

import { Combobox, ControlSize, Field, Heading, HeadingSize, IconButton } from '@lorewyrm/design-system';

import { useUndoToast } from '../feedback/use-undo-toast';
import { HidePlayedSwitch } from '../played/hide-played-switch';
import { PlayedMark } from '../played/played-mark';
import { usePlayedFilter } from '../played/use-played-filter';
import { useQueuedValue } from '../relay/use-queued-value';
import { campaignArticlesPath } from '../routing/app-path';
import type { sessionScenes_session$key } from './__generated__/sessionScenes_session.graphql';
import type { sessionScenesQuery } from './__generated__/sessionScenesQuery.graphql';
import { OrderedPlanList, PlanHint, PlanRow, PlanRowText, PlanSection } from './session-plan.styled';
import { useChangeSessionScenesMutation } from './use-change-session-scenes-mutation';

const noScene = 'none';

export type SceneOption = { id: string; name: string; searchTexts: readonly string[]; isPlayed: boolean };

export type PlannedScenes = { startId: string | null; expectedIds: readonly string[] };

type SavedPlan = {
  readonly startScene: { readonly articleId: string } | null | undefined;
  readonly expectedScenes: readonly { readonly articleId: string }[];
};

const query = graphql`
  query sessionScenesQuery($id: ID!) {
    node(id: $id) {
      ... on Session {
        plan {
          startScene {
            articleId
          }
          expectedScenes {
            articleId
          }
        }
      }
    }
  }
`;

const scenesOf = (plan: SavedPlan | null | undefined): PlannedScenes => ({
  startId: plan?.startScene?.articleId ?? null,
  expectedIds: plan?.expectedScenes.map(({ articleId }) => articleId) ?? [],
});

type SessionScenesProps = {
  session: sessionScenes_session$key;
  scenes: readonly SceneOption[];
  onSaved?: () => void;
};

export function SessionScenes({ session: sessionRef, scenes, onSaved }: SessionScenesProps) {
  const environment = useRelayEnvironment();
  const { execute } = useChangeSessionScenesMutation();
  const { id, campaign, plan } = useFragment(
    graphql`
      fragment sessionScenes_session on Session {
        id
        campaign {
          campaignId
        }
        plan {
          startScene {
            articleId
            name
          }
          expectedScenes {
            articleId
            name
          }
        }
      }
    `,
    sessionRef,
  );
  const saved = useMemo(() => scenesOf(plan), [plan]);
  const save = useCallback(
    async ({ startId, expectedIds }: PlannedScenes) => {
      await execute({ input: { id, startSceneId: startId, expectedSceneIds: expectedIds } });
      onSaved?.();
    },
    [execute, id, onSaved],
  );
  const load = useCallback(
    async () => scenesOf((await fetchQuery<sessionScenesQuery>(environment, query, { id }).toPromise())?.node?.plan),
    [environment, id],
  );
  const { value, change } = useQueuedValue(saved, save, load);
  const savedNames = [plan?.startScene, ...(plan?.expectedScenes ?? [])].flatMap((scene): [string, string][] =>
    scene ? [[scene.articleId, scene.name]] : [],
  );

  return (
    <SessionScenesFields
      campaignId={campaign.campaignId}
      scenes={scenes}
      savedNames={savedNames}
      value={value}
      change={change}
    />
  );
}

type SessionScenesFieldsProps = {
  campaignId: string;
  scenes: readonly SceneOption[];
  savedNames?: readonly [string, string][];
  value: PlannedScenes;
  change: (update: (current: PlannedScenes) => PlannedScenes) => void;
};

export function SessionScenesFields({ campaignId, scenes, savedNames = [], value, change }: SessionScenesFieldsProps) {
  const { t } = useLingui();
  const showUndo = useUndoToast();
  const names = new Map<string, string>([
    ...savedNames,
    ...scenes.map((scene): [string, string] => [scene.id, scene.name]),
  ]);
  const { hidesPlayed, setHidesPlayed } = usePlayedFilter();
  const played = new Set(scenes.filter(({ isPlayed }) => isPlayed).map((scene) => scene.id));
  const options = scenes.map((scene) => ({
    value: scene.id,
    label: scene.name,
    keywords: [...scene.searchTexts],
    description: scene.isPlayed ? t`Played` : undefined,
  }));
  const offered = hidesPlayed ? options.filter(({ value: sceneId }) => !played.has(sceneId)) : options;
  const pathOf = (sceneId: string) => campaignArticlesPath(campaignId, sceneId);

  const insert = (sceneId: string, index: number) =>
    change((current) => ({
      ...current,
      expectedIds: current.expectedIds.includes(sceneId)
        ? current.expectedIds
        : [...current.expectedIds.slice(0, index), sceneId, ...current.expectedIds.slice(index)],
    }));

  const move = (sceneId: string, offset: number) =>
    change((current) => {
      const index = current.expectedIds.indexOf(sceneId);
      const without = current.expectedIds.filter((candidate) => candidate !== sceneId);
      const target = index + offset;

      return { ...current, expectedIds: [...without.slice(0, target), sceneId, ...without.slice(target)] };
    });

  const remove = (sceneId: string, name: string, index: number) => {
    change((current) => ({
      ...current,
      expectedIds: current.expectedIds.filter((candidate) => candidate !== sceneId),
    }));
    showUndo({ title: t`Removed ${name}`, onUndo: () => insert(sceneId, index) });
  };

  return (
    <PlanSection aria-labelledby="scenes-heading">
      <Heading level={3} size={HeadingSize.Small} id="scenes-heading">
        {t`Scenes`}
      </Heading>
      {scenes.length === 0 && names.size === 0 ? (
        <PlanHint>
          {t`This campaign has no scenes yet.`}{' '}
          <Link to={campaignArticlesPath(campaignId)}>{t`Write one in the articles`}</Link>
        </PlanHint>
      ) : (
        <>
          <HidePlayedSwitch hidesPlayed={hidesPlayed} onChange={setHidesPlayed} />
          <Field label={t`Start scene`}>
            <Combobox
              options={[
                { value: noScene, label: t`No start scene` },
                ...offered,
                ...options.filter((option) => option.value === value.startId && !offered.includes(option)),
              ]}
              value={value.startId ?? noScene}
              onValueChange={(next) => change((current) => ({ ...current, startId: next === noScene ? null : next }))}
              placeholder={t`No start scene`}
              searchPlaceholder={t`Search scenes`}
              emptyText={t`No scene found`}
            />
          </Field>
          {value.startId && (
            <PlanRow>
              <PlanRowText>
                <Link to={pathOf(value.startId)}>{t`Open ${names.get(value.startId) ?? ''}`}</Link>
              </PlanRowText>
              {played.has(value.startId) && <PlayedMark />}
            </PlanRow>
          )}
          {value.expectedIds.length > 0 && (
            <OrderedPlanList aria-label={t`Expected scenes`}>
              {value.expectedIds.map((sceneId, index) => {
                const name = names.get(sceneId) ?? '';

                return (
                  <li key={sceneId}>
                    <PlanRow>
                      <PlanRowText>
                        {index + 1}. <Link to={pathOf(sceneId)}>{name}</Link>
                      </PlanRowText>
                      {played.has(sceneId) && <PlayedMark />}
                      <IconButton
                        label={t`Move ${name} up`}
                        icon={<ArrowUp aria-hidden />}
                        size={ControlSize.Small}
                        disabled={index === 0}
                        onClick={() => move(sceneId, -1)}
                      />
                      <IconButton
                        label={t`Move ${name} down`}
                        icon={<ArrowDown aria-hidden />}
                        size={ControlSize.Small}
                        disabled={index === value.expectedIds.length - 1}
                        onClick={() => move(sceneId, 1)}
                      />
                      <IconButton
                        label={t`Remove ${name}`}
                        icon={<X aria-hidden />}
                        size={ControlSize.Small}
                        onClick={() => remove(sceneId, name, index)}
                      />
                    </PlanRow>
                  </li>
                );
              })}
            </OrderedPlanList>
          )}
          <Field label={t`Add an expected scene`}>
            <Combobox
              options={offered.filter((option) => !value.expectedIds.includes(option.value))}
              value={null}
              onValueChange={(sceneId) => insert(sceneId, value.expectedIds.length)}
              placeholder={t`Pick a scene`}
              searchPlaceholder={t`Search scenes`}
              emptyText={t`No scene found`}
            />
          </Field>
        </>
      )}
    </PlanSection>
  );
}
