import { useLingui } from '@lingui/react/macro';
import { Plus, UserRound } from 'lucide-react';
import { useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useSearchParams } from 'react-router';

import { Button, ButtonVariant, EmptyState, Heading } from '@dm-tool/design-system';

import { CharacterCard } from '../../characters/character-card';
import { isFormerCharacter } from '../../characters/character-status';
import { NewCharacterDialog } from '../../characters/new-character-dialog';
import { useCharacterActions } from '../../characters/use-character-actions';
import { newCharacterParameter } from '../../routing/app-path';
import { CardGrid, Page, PageSection } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { myCharactersPageQuery } from './__generated__/myCharactersPageQuery.graphql';

function MyCharacters() {
  const { t } = useLingui();
  const [fetchKey, setFetchKey] = useState(0);
  const [search, setSearch] = useSearchParams();
  const actions = useCharacterActions({ onChanged: () => setFetchKey((key) => key + 1) });
  const data = useLazyLoadQuery<myCharactersPageQuery>(
    graphql`
      query myCharactersPageQuery {
        myCharacters {
          id
          status
          ...characterCard_character
        }
      }
    `,
    {},
    { fetchPolicy: 'store-and-network', fetchKey },
  );
  const characters = data.myCharacters.filter((character) => !actions.deletedIds.includes(character.id));
  const sections = [
    { title: t`Current characters`, entries: characters.filter(({ status }) => !isFormerCharacter(status)) },
    { title: t`Former characters`, entries: characters.filter(({ status }) => isFormerCharacter(status)) },
  ].filter(({ entries }) => entries.length > 0);

  const createButton = (
    <Button
      variant={ButtonVariant.Primary}
      iconStart={<Plus aria-hidden />}
      onClick={() => setSearch({ [newCharacterParameter]: '1' })}
    >
      {t`Create character`}
    </Button>
  );

  return (
    <Page
      title={t`My characters`}
      description={t`All your characters, across campaigns and rule systems.`}
      actions={characters.length > 0 ? createButton : undefined}
    >
      {sections.map(({ title, entries }) => (
        <PageSection key={title}>
          <Heading level={2}>{title}</Heading>
          <CardGrid role="list" aria-label={title}>
            {entries.map((character) => (
              <CharacterCard key={character.id} character={character} campaignId={null} actions={actions} />
            ))}
          </CardGrid>
        </PageSection>
      ))}
      {characters.length === 0 && (
        <EmptyState
          icon={<UserRound />}
          title={t`No characters yet`}
          description={t`Create your first character. You can assign it to a campaign later.`}
          action={createButton}
        />
      )}
      {search.has(newCharacterParameter) && <NewCharacterDialog onClose={() => setSearch({}, { replace: true })} />}
    </Page>
  );
}

export function MyCharactersPage() {
  return (
    <PageQueryBoundary>
      <MyCharacters />
    </PageQueryBoundary>
  );
}
