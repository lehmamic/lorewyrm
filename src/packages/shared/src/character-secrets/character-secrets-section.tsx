import { useId } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { useIsPrinting } from '../character-sheet/use-is-printing';
import { PageSection } from '../pages/page';
import type { characterSecretsSection_character$key } from './__generated__/characterSecretsSection_character.graphql';
import { useSecretsGroup } from './use-secrets-group';

export function CharacterSecretsSection({ character }: { character: characterSecretsSection_character$key }) {
  const headingId = useId();
  const isPrinting = useIsPrinting();
  const group = useSecretsGroup(
    useFragment(
      graphql`
        fragment characterSecretsSection_character on Character {
          ...useSecretsGroup_character
        }
      `,
      character,
    ),
    2,
  );

  return (
    !isPrinting &&
    group && (
      <PageSection aria-labelledby={headingId}>
        <Heading level={2} size={HeadingSize.Small} id={headingId}>
          {group.label}
        </Heading>
        {group.content}
      </PageSection>
    )
  );
}
