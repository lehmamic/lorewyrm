import { useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Field } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { AliasInput } from '../links/alias-input';
import { useRefreshLinks } from '../links/link-index-context';
import type { characterAliases_character$key } from './__generated__/characterAliases_character.graphql';
import { useChangeCharacterAliasesMutation } from './use-change-character-aliases-mutation';

export const aliasMaximumLength = 120;

export function CharacterAliases({ character: characterKey }: { character: characterAliases_character$key }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const refreshLinks = useRefreshLinks();
  const { execute } = useChangeCharacterAliasesMutation();
  const { id, aliases, viewerCanEdit } = useFragment(
    graphql`
      fragment characterAliases_character on Character {
        id
        aliases
        viewerCanEdit
      }
    `,
    characterKey,
  );
  const [pending, setPending] = useState<string[] | null>(null);
  const queued = useRef<string[] | null>(null);
  const isSaving = useRef(false);

  if (!viewerCanEdit) {
    return null;
  }

  const save = async (next: string[]) => {
    setPending(next);
    queued.current = next;
    if (isSaving.current) {
      return;
    }

    isSaving.current = true;
    try {
      while (queued.current) {
        const latest = queued.current;
        queued.current = null;
        await execute({ input: { id, aliases: latest } });
        refreshLinks();
      }
    } catch (error) {
      queued.current = null;
      showError(error);
    } finally {
      isSaving.current = false;
      setPending(null);
    }
  };

  return (
    <Field
      label={t`Aliases`}
      description={t`Other names of this character. Texts link to it by these names too. Changes are saved at once.`}
    >
      <AliasInput value={pending ?? aliases} onChange={(next) => void save(next)} maxLength={aliasMaximumLength} />
    </Field>
  );
}
