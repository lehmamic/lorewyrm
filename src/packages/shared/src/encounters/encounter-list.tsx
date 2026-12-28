import { useLingui } from '@lingui/react/macro';
import { CalendarDays, Check, Clapperboard } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { Button, ControlSize, Select, StatusDot, Switch, Text, TextColor, Tooltip } from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';
import { ListControls, ListGroups, ListNoMatch } from '../lists/list-controls.styled';
import { ListGroup } from '../lists/list-group';
import { groupByTarget, knownFilter, matchesFilter, targetsOf } from '../lists/list-target';
import { ListTargetFilter } from '../lists/list-target-filter';
import { campaignArticlesPath, campaignEncountersPath, campaignSessionsPath } from '../routing/app-path';
import { urlSearchOf, useUrlState } from '../routing/url-state';
import type {
  encounterList_encounter$data,
  encounterList_encounter$key,
} from './__generated__/encounterList_encounter.graphql';
import {
  EncounterItem,
  EncounterItems,
  EncounterLink,
  EncounterLinkMeta,
  EncounterLinkText,
  EncounterLinkTitle,
  EncounterPlayed,
  EncounterTargets,
} from './encounter-list.styled';
import { EncounterGrouping, encounterListSchema, PlayedFilter } from './encounter-list-schema';
import { byTitle } from './encounter-order';
import { ratingTone } from './encounter-rating';
import { useEncounterRatingLabels } from './use-encounter-rating-labels';

export type EncounterListProps = {
  campaignId: string;
  encounters: encounterList_encounter$key;
  activeId: string | null;
};

type Encounter = encounterList_encounter$data[number];

const scenesOf = ({ scenes }: Encounter) => scenes.map(({ articleId, name }) => ({ id: articleId, name }));
const sessionsOf = ({ session }: Encounter) => (session ? [{ id: session.sessionId, name: session.title }] : []);

export function EncounterList({ campaignId, encounters: encountersRef, activeId }: EncounterListProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { summary, description } = useEncounterRatingLabels();
  const [state, change] = useUrlState(encounterListSchema);
  const linkSearch = urlSearchOf(encounterListSchema, state);
  const encounters = useFragment(
    graphql`
      fragment encounterList_encounter on Encounter @relay(plural: true) {
        id
        title
        isPlayed
        scenes {
          articleId
          name
        }
        session {
          sessionId
          title
        }
        rating(locale: $locale) {
          issue
          opponents
          difficulty {
            rating
            value
          }
        }
      }
    `,
    encountersRef,
  );
  const scenes = targetsOf(encounters, scenesOf, locale);
  const sessions = targetsOf(encounters, sessionsOf, locale);
  const scene = knownFilter(state.scene, scenes);
  const session = knownFilter(state.session, sessions);
  const hidesPlayed = state.played === PlayedFilter.Hide;
  const visible = byTitle(encounters, locale).filter(
    (encounter) =>
      matchesFilter(scenesOf(encounter), scene) &&
      matchesFilter(sessionsOf(encounter), session) &&
      !(hidesPlayed && encounter.isPlayed),
  );
  const isGrouped = state.grouping !== EncounterGrouping.None;
  const [groupTargetsOf, noGroupLabel] =
    state.grouping === EncounterGrouping.Session
      ? ([sessionsOf, t`Without session`] as const)
      : ([scenesOf, t`Without scene`] as const);

  const items = (listed: readonly Encounter[], label: { 'aria-label': string } | { 'aria-labelledby': string }) => (
    <EncounterItems {...label}>
      {listed.map((encounter) => {
        const { id, title, rating, isPlayed } = encounter;
        const itemScenes = scenesOf(encounter);
        const itemSession = sessionsOf(encounter)[0];

        return (
          <EncounterItem key={id}>
            <Tooltip content={description(rating)} side="right">
              <EncounterLink
                to={campaignEncountersPath(campaignId, id, linkSearch)}
                aria-current={id === activeId ? 'page' : undefined}
              >
                <StatusDot tone={ratingTone(rating)} />
                <EncounterLinkText>
                  <EncounterLinkTitle>{title}</EncounterLinkTitle>
                  <EncounterLinkMeta>{summary(rating)}</EncounterLinkMeta>
                  {isPlayed && (
                    <EncounterPlayed>
                      <Check aria-hidden />
                      {t`Played`}
                    </EncounterPlayed>
                  )}
                </EncounterLinkText>
              </EncounterLink>
            </Tooltip>
            {(itemScenes.length > 0 || itemSession) && (
              <EncounterTargets>
                {itemScenes.map(({ id: sceneId, name }) => (
                  <Link key={sceneId} to={campaignArticlesPath(campaignId, sceneId)} aria-label={t`Scene: ${name}`}>
                    <Clapperboard aria-hidden />
                    <span>{name}</span>
                  </Link>
                ))}
                {itemSession && (
                  <Link
                    to={campaignSessionsPath(campaignId, itemSession.id)}
                    aria-label={t`Session: ${itemSession.name}`}
                  >
                    <CalendarDays aria-hidden />
                    <span>{itemSession.name}</span>
                  </Link>
                )}
              </EncounterTargets>
            )}
          </EncounterItem>
        );
      })}
    </EncounterItems>
  );

  return (
    <>
      <ListControls>
        <ListTargetFilter
          label={t`Filter by scene`}
          allLabel={t`All scenes`}
          noneLabel={t`Without scene`}
          searchLabel={t`Search scenes`}
          targets={scenes}
          value={scene}
          onValueChange={(next) => change({ scene: next })}
        />
        <ListTargetFilter
          label={t`Filter by session`}
          allLabel={t`All sessions`}
          noneLabel={t`Without session`}
          searchLabel={t`Search sessions`}
          targets={sessions}
          value={session}
          onValueChange={(next) => change({ session: next })}
        />
        <Select
          size={ControlSize.Small}
          aria-label={t`Group by`}
          options={[
            { value: EncounterGrouping.None, label: t`No groups` },
            { value: EncounterGrouping.Scene, label: t`By scene` },
            { value: EncounterGrouping.Session, label: t`By session` },
          ]}
          value={state.grouping}
          onValueChange={(next) => change({ grouping: next as EncounterGrouping })}
        />
        <Switch
          size={ControlSize.Small}
          label={t`Hide played`}
          checked={hidesPlayed}
          onCheckedChange={(checked) => change({ played: checked ? PlayedFilter.Hide : PlayedFilter.Show })}
        />
      </ListControls>
      {visible.length === 0 && (
        <ListNoMatch>
          <Text color={TextColor.Muted}>{t`No encounter matches.`}</Text>
          <Button
            size={ControlSize.Small}
            onClick={() => change({ scene: null, session: null, played: PlayedFilter.Show })}
          >
            {t`Show all encounters`}
          </Button>
        </ListNoMatch>
      )}
      {visible.length > 0 && !isGrouped && items(visible, { 'aria-label': t`Encounters` })}
      {visible.length > 0 && isGrouped && (
        <ListGroups>
          {groupByTarget(visible, groupTargetsOf, locale).map(({ target, items: grouped }) => (
            <ListGroup key={target?.id ?? ''} name={target?.name ?? noGroupLabel} count={grouped.length}>
              {(headingId) => items(grouped, { 'aria-labelledby': headingId })}
            </ListGroup>
          ))}
        </ListGroups>
      )}
    </>
  );
}
