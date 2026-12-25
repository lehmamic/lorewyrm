import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { HeadingSize } from '@lorewyrm/design-system';

import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { MarkdownText } from '../markdown/markdown-text';
import { HeaderLineHeading } from '../plugin-display/header-line.styled';
import type { statblockReading_statblock$key } from './__generated__/statblockReading_statblock.graphql';
import { BaseMissingAlert } from './base-missing-alert';
import { StatblockBody } from './statblock-body';
import { StatblockNotes } from './statblock-card.styled';
import { parseStatblockData } from './statblock-data';
import { StatblockHoldAlert } from './statblock-hold-alert';
import { useStatblockView } from './use-statblock-view';

export type StatblockReadingProps = {
  statblock: statblockReading_statblock$key;
  pluginId: string;
};

export function StatblockReading({ statblock: statblockKey, pluginId }: StatblockReadingProps) {
  const { t } = useLingui();
  const { id, data, notes, migrationHold, view } = useFragment(
    graphql`
      fragment statblockReading_statblock on Statblock {
        id
        data
        notes
        migrationHold {
          targetVersion
        }
        view(locale: $locale) {
          data
          isBaseAvailable
        }
      }
    `,
    statblockKey,
  );
  const source = view?.data ?? data;
  const state = useStatblockView(
    pluginId,
    useMemo(() => parseStatblockData(source), [source]),
  );

  return (
    <LinkScope self={{ kind: LinkKind.Statblock, id }}>
      {view?.isBaseAvailable === false && <BaseMissingAlert />}
      {migrationHold && <StatblockHoldAlert version={migrationHold.targetVersion} />}
      <StatblockBody {...state} />
      {notes && (
        <StatblockNotes>
          <HeaderLineHeading level={3} size={HeadingSize.Small}>
            {t`Notes`}
          </HeaderLineHeading>
          <MarkdownText>{notes}</MarkdownText>
        </StatblockNotes>
      )}
    </LinkScope>
  );
}
