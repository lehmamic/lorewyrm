import { useLingui } from '@lingui/react/macro';
import { EyeOff } from 'lucide-react';
import { useId } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Badge, MarkdownView } from '@lorewyrm/design-system';

import { useDateFormat } from '../i18n/format-date';
import { plainMarkdown } from '../print/print-markdown';
import { parseLocalDateTime } from '../relay/scalars';
import { LogSecretPart } from '../session-logs/log-secret-part';
import { useSessionLogLabels } from '../session-logs/use-session-log-labels';
import { useSessionLabels } from '../sessions/use-session-labels';
import type { printStorySession_session$key } from './__generated__/printStorySession_session.graphql';
import { PrintStoryEntry, PrintStoryMeta, PrintStorySessionRoot } from './print-story.styled';
import { isOnlyForViewer, splitStoryEntries } from './story-entry-parts';

const textHeadings = { ...plainMarkdown, h1: 'h5', h2: 'h5', h3: 'h5', h4: 'h6', h5: 'h6' } as const;
const secretHeadings = { ...plainMarkdown, h1: 'h6', h2: 'h6', h3: 'h6', h4: 'h6', h5: 'h6' } as const;

export function PrintStorySession({ session: sessionRef }: { session: printStorySession_session$key }) {
  const { t } = useLingui();
  const { formatDate } = useDateFormat();
  const { personName } = useSessionLabels();
  const { logTitle } = useSessionLogLabels();
  const headingId = useId();
  const { title, date, entries } = useFragment(
    graphql`
      fragment printStorySession_session on StorySession {
        title
        date
        entries {
          logId
          kind
          text
          secret
          isReleased
          isSecretReleased
          author {
            displayName
            isViewer
          }
          character {
            name
          }
        }
      }
    `,
    sessionRef,
  );
  const { gameMasterLogs, playerEntries } = splitStoryEntries(entries);

  return (
    <PrintStorySessionRoot aria-labelledby={headingId}>
      <h3 id={headingId}>{title}</h3>
      {date && <PrintStoryMeta>{formatDate(parseLocalDateTime(date).toLocalDate())}</PrintStoryMeta>}
      {[...gameMasterLogs, ...playerEntries].map((entry) => (
        <PrintStoryEntry key={entry.logId}>
          <h4>{logTitle(entry.kind, entry.character?.name)}</h4>
          <PrintStoryMeta>
            {entry.author.isViewer ? t`You` : personName(entry.author.displayName)}
            {isOnlyForViewer(entry) && <Badge icon={<EyeOff aria-hidden />}>{t`Only you`}</Badge>}
          </PrintStoryMeta>
          {entry.text && <MarkdownView components={textHeadings}>{entry.text}</MarkdownView>}
          {entry.secret && (
            <LogSecretPart level={5} isReleased={entry.isSecretReleased ?? false}>
              <MarkdownView components={secretHeadings}>{entry.secret}</MarkdownView>
            </LogSecretPart>
          )}
        </PrintStoryEntry>
      ))}
      {entries.length === 0 && <PrintStoryMeta>{t`No entry yet.`}</PrintStoryMeta>}
    </PrintStorySessionRoot>
  );
}
