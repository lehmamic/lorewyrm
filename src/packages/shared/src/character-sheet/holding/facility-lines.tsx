import { useLingui } from '@lingui/react/macro';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { EntryName } from '../../links/entry-name';
import { Muted, TurnLines } from './holding.styled';
import { facilitiesOf } from './holding-state';
import type { HoldingTexts } from './use-holding-texts';

type FacilityLinesProps = { label: string; play: CharacterPlay; texts: HoldingTexts };

export function FacilityLines({ label, play, texts }: FacilityLinesProps) {
  const { t } = useLingui();

  return (
    <TurnLines aria-label={label}>
      {Object.entries(facilitiesOf(play)).map(([id, { entry, size, build, order }]) => (
        <li key={id}>
          <EntryName entryId={entry}>{texts.entryName(entry)}</EntryName>
          {`, ${texts.text(size.name)}`}
          {build && (
            <Muted>
              {' · '}
              {t`Under construction, ${texts.progress(build.done, build.days)}`}
            </Muted>
          )}
          {order && <Muted>{` · ${texts.text(order.name)}, ${texts.progress(order.done, order.days)}`}</Muted>}
        </li>
      ))}
    </TurnLines>
  );
}
