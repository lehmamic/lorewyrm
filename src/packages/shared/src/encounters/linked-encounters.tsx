import { useLingui } from '@lingui/react/macro';
import { Plus, Unlink } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import {
  Button,
  Combobox,
  ControlSize,
  Field,
  Heading,
  HeadingSize,
  IconButton,
  Spinner,
  Text,
  TextColor,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useLocale } from '../i18n/locale-provider';
import { QueryBoundary } from '../relay/query-boundary';
import { campaignEncountersPath } from '../routing/app-path';
import type { linkedEncountersQuery } from './__generated__/linkedEncountersQuery.graphql';
import { EncounterLinkKind } from './encounter-link';
import { byTitle } from './encounter-order';
import { EncounterRatingDot } from './encounter-rating-dot';
import { LinkedFacts, LinkedItem, LinkedItems, LinkedRoot, LinkedTitle } from './linked-encounters.styled';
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
  const showUndo = useUndoToast();
  const { link, isProcessing } = useEncounterLink(target.kind);
  const creation = useCreateEncounter(campaignId);
  const { campaign } = useLazyLoadQuery<linkedEncountersQuery>(
    graphql`
      query linkedEncountersQuery($id: ID!, $locale: String!) {
        campaign(id: $id) {
          id
          encounters {
            id
            title
            scene {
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
    { fetchPolicy: 'store-and-network' },
  );
  const encounters = byTitle(campaign?.encounters ?? [], locale);
  const placeOf = ({ scene, session }: (typeof encounters)[number]) =>
    target.kind === EncounterLinkKind.Scene
      ? scene && { id: scene.articleId, name: scene.name }
      : session && { id: session.sessionId, name: session.title };
  const linked = encounters.filter((encounter) => placeOf(encounter)?.id === target.id);
  const others = encounters.filter((encounter) => placeOf(encounter)?.id !== target.id);

  const change = async (encounter: (typeof encounters)[number], targetId: string | null) => {
    const { id, title } = encounter;
    const previous = placeOf(encounter);

    try {
      await link(id, targetId);
      if (previous) {
        showUndo({
          title: targetId ? t`Moved ${title} here` : t`Removed ${title} from here`,
          onUndo: () => void link(id, previous.id).catch(showError),
        });
      }
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      {linked.length > 0 ? (
        <LinkedItems aria-label={t`Encounters`}>
          {linked.map((encounter) => (
            <LinkedItem key={encounter.id}>
              <LinkedFacts>
                <LinkedTitle>
                  <Link to={campaignEncountersPath(campaignId, encounter.id)}>{encounter.title}</Link>
                </LinkedTitle>
                <EncounterRatingDot encounter={encounter} />
              </LinkedFacts>
              <IconButton
                label={t`Remove ${encounter.title} from here`}
                icon={<Unlink aria-hidden />}
                size={ControlSize.Small}
                disabled={isProcessing}
                onClick={() => void change(encounter, null)}
              />
            </LinkedItem>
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
              description: placeOf(encounter)?.name,
            }))}
            value={null}
            disabled={isProcessing}
            onValueChange={(id) => {
              const encounter = others.find((candidate) => candidate.id === id);
              if (encounter) {
                void change(encounter, target.id);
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
    <LinkedRoot aria-labelledby="linked-encounters-heading">
      <Heading level={3} size={HeadingSize.Small} id="linked-encounters-heading">
        {t`Encounters`}
      </Heading>
      <QueryBoundary
        fallback={<Spinner label={t`Loading`} />}
        errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
      >
        <LoadedEncounters {...props} />
      </QueryBoundary>
    </LinkedRoot>
  );
}
