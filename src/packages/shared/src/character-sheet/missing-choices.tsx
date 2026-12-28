import { useLingui } from '@lingui/react/macro';
import { useRef } from 'react';

import { Alert, Button, ControlSize, Tone } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { useListsName } from '../characters/use-lists-name';
import { readableMembers } from '../features/chosen-lists';
import { useChoiceChanges } from './choice-changes-context';
import { useIsLocked } from './features/list-picks';
import { MissingButtons, MissingRoot } from './missing-choices.styled';

export function MissingChoices({ pack }: { pack: PluginPack }) {
  const { t } = useLingui();
  const nameOf = useListsName(pack);
  const isLocked = useIsLocked();
  const { changeable, change } = useChoiceChanges();
  const rootRef = useRef<HTMLDivElement>(null);
  const missing = changeable.filter((list) => readableMembers({ ...list, members: list.missing }, isLocked).length > 0);

  // Stays without content, it takes the focus when the last button is gone.
  const title = t`Something is still to choose`;

  return (
    <MissingRoot ref={rootRef} tabIndex={-1}>
      {missing.length > 0 && (
        <Alert tone={Tone.Warning} role="status" aria-label={title} title={title}>
          <MissingButtons>
            {missing.map((list) => {
              const name = nameOf([list]);
              return (
                <Button
                  key={list.id}
                  size={ControlSize.Small}
                  onClick={() => change([list], { fallbackFocus: rootRef })}
                >
                  {t`Choose ${name}`}
                </Button>
              );
            })}
          </MissingButtons>
        </Alert>
      )}
    </MissingRoot>
  );
}
