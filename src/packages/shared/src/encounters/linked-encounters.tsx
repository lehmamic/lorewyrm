import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import {
  Button,
  Combobox,
  ControlSize,
  Field,
  Heading,
  HeadingSize,
  Spinner,
  Text,
  TextColor,
} from '@lorewyrm/design-system';

import { useChangeWithUndo } from '../feedback/use-change-with-undo';
import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { LinkedRow, LinkedSection } from '../lists/linked-list';
import { LinkedItems } from '../lists/linked-list.styled';
import { QueryBoundary } from '../relay/query-boundary';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { campaignEncountersPath } from '../routing/app-path';
import type { linkedEncountersQuery } from './__generated__/linkedEncountersQuery.graphql';
import { EncounterLinkKind } from './encounter-link';
import { byTitle } from './encounter-order';
import { EncounterRatingDot } from './encounter-rating-dot';
import { type EncounterTarget, useCreateEncounter } from './use-create-encounter';
import { useEncounterLink } from './use-encounter-link';

export type LinkedEncountersProps = {
  campaignId: string;
  target: EncounterTarget;
};

function LoadedEncounters({ campaignId, target }: LinkedEncountersProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const changeWithUndo = useChangeWithUndo();
  const { link, isProcessing } = useEncounterLink(target.kind);
  const creation = useCreateEncounter(campaignId);
  const { campaign } = useRevisitedQuery<linkedEncountersQuery>(
    graphql`
      query linkedEncountersQuery($id: ID!, $locale: String!) {
        campaign(id: $id) {
          id
          encounters {
            id
            title
            scenes {
              articleId
              name
            }
            session {
              sessionId
              title
            }
            ...encounterRatingDot_encounter
          }
        }
      }
    `,
    { id: campaignId, locale },
  );
  const encounters = byTitle(campaign?.encounters ?? [], locale);
  const isScene = target.kind === EncounterLinkKind.Scene;
  const placesOf = ({ scenes, session }: (typeof encounters)[number]) => {
    if (isScene) {
      return scenes.map(({ articleId, name }) => ({ id: articleId, name }));
    }
    return session ? [{ id: session.sessionId, name: session.title }] : [];
  };
  const isHere = (encounter: (typeof encounters)[number]) => placesOf(encounter).some(({ id }) => id === target.id);
  const linked = encounters.filter(isHere);
  const others = encounters.filter((encounter) => !isHere(encounter));

  const add = (encounter: (typeof encounters)[number]) => {
    const { id, title, session } = encounter;
    const left = isScene ? null : session?.sessionId;

    if (left) {
      void changeWithUndo(
        t`Moved ${title} here`,
        () => link(id, target.id, true),
        () => link(id, left, true),
      );
    } else if (isScene) {
      void changeWithUndo(
        t`Added ${title} here`,
        () => link(id, target.id, true),
        () => link(id, target.id, false),
      );
    } else {
      void link(id, target.id, true).catch(showError);
    }
  };
  const remove = ({ id, title }: (typeof encounters)[number]) =>
    void changeWithUndo(
      t`Removed ${title} from here`,
      () => link(id, target.id, false),
      () => link(id, target.id, true),
    );

  return (
    <>
      {linked.length > 0 ? (
        <LinkedItems aria-label={t`Encounters`}>
          {linked.map((encounter) => (
            <LinkedRow
              key={encounter.id}
              title={<Link to={campaignEncountersPath(campaignId, encounter.id)}>{encounter.title}</Link>}
              remove={{ label: t`Remove ${encounter.title} from here`, onRemove: () => remove(encounter) }}
            >
              <EncounterRatingDot encounter={encounter} />
            </LinkedRow>
          ))}
        </LinkedItems>
      ) : (
        <Text color={TextColor.Muted}>{t`No encounter here yet.`}</Text>
      )}
      {others.length > 0 && (
        <Field label={t`Add an existing encounter`}>
          <Combobox
            options={others.map((encounter) => ({
              value: encounter.id,
              label: encounter.title,
              description:
                placesOf(encounter)
                  .map(({ name }) => name)
                  .join(', ') || undefined,
            }))}
            value={null}
            disabled={isProcessing}
            onValueChange={(id) => {
              const encounter = others.find((candidate) => candidate.id === id);
              if (encounter) {
                add(encounter);
              }
            }}
            placeholder={t`Pick an encounter`}
            searchPlaceholder={t`Search encounters`}
            emptyText={t`No encounter found`}
          />
        </Field>
      )}
      <Button
        size={ControlSize.Small}
        iconStart={<Plus aria-hidden />}
        disabled={creation.isProcessing}
        onClick={() =>
          void creation
            .create(
              encounters.map(({ title }) => title),
              target,
            )
            .catch(showError)
        }
      >
        {t`New encounter`}
      </Button>
    </>
  );
}

export function LinkedEncounters(props: LinkedEncountersProps) {
  const { t } = useLingui();

  return (
    <LinkedSection labelledBy="linked-encounters-heading">
      <Heading level={3} size={HeadingSize.Small} id="linked-encounters-heading">
        {t`Encounters`}
      </Heading>
      <QueryBoundary
        fallback={<Spinner label={t`Loading`} />}
        errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
      >
        <LoadedEncounters {...props} />
      </QueryBoundary>
    </LinkedSection>
  );
}
