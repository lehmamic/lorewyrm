import { useId } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { PageSection } from '../pages/page';
import type { characterSecretsSection_character$key } from './__generated__/characterSecretsSection_character.graphql';
import { useSecretsGroup } from './use-secrets-group';

// For a page without a sheet, where the rule system cannot run
export function CharacterSecretsSection({ character }: { character: characterSecretsSection_character$key }) {
  const headingId = useId();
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
