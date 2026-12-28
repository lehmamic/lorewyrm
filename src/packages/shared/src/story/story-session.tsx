import { useLingui } from '@lingui/react/macro';
import { EyeOff, NotebookPen } from 'lucide-react';
import { memo, type Ref, useId, useState } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  ControlSize,
  Heading,
  HeadingSize,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';

import { useDateFormat } from '../i18n/format-date';
import { MarkdownText } from '../markdown/markdown-text';
import { parseLocalDateTime } from '../relay/scalars';
import { campaignSessionsPath, newSessionLogPath } from '../routing/app-path';
import { LogSecretPart } from '../session-logs/log-secret-part';
import { useSessionLogLabels } from '../session-logs/use-session-log-labels';
import { useSessionLabels } from '../sessions/use-session-labels';
import type { storySession_session$data, storySession_session$key } from './__generated__/storySession_session.graphql';
import { StoryAuthor, StoryEntryTitle, StoryLog, StorySessionHeader, StorySessionRoot } from './story.styled';
import { isOnlyForViewer, splitStoryEntries } from './story-entry-parts';

const textHeadings = { h1: 'h4', h2: 'h4', h3: 'h5', h4: 'h6', h5: 'h6' } as const;
const secretHeadings = { h1: 'h5', h2: 'h5', h3: 'h6', h4: 'h6', h5: 'h6' } as const;

type Entry = storySession_session$data['entries'][number];

function useAuthorName() {
  const { t } = useLingui();
  const { personName } = useSessionLabels();

  return (author: Entry['author']) => (author.isViewer ? t`You` : personName(author.displayName));
}

function GameMasterLog({ log }: { log: Entry }) {
  const { kindLabel } = useSessionLogLabels();
  const authorName = useAuthorName();
  const headingId = useId();

  return (
    <StoryLog aria-labelledby={headingId}>
      <div>
        <Heading level={3} size={HeadingSize.Small} id={headingId}>
          {kindLabel(log.kind)}
        </Heading>
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {authorName(log.author)}
        </Text>
      </div>
      {log.text && <MarkdownText components={textHeadings}>{log.text}</MarkdownText>}
      {log.secret && (
        <LogSecretPart level={4} isReleased={log.isSecretReleased ?? false}>
          <MarkdownText components={secretHeadings}>{log.secret}</MarkdownText>
        </LogSecretPart>
      )}
    </StoryLog>
  );
}

function PlayerEntries({ entries }: { entries: readonly Entry[] }) {
  const { t } = useLingui();
  const { logTitle } = useSessionLogLabels();
  const authorName = useAuthorName();
  // The closed ones, so that an entry that loads later is open.
  const [closed, setClosed] = useState<readonly string[]>([]);
  const ids = entries.map(({ logId }) => logId);

  return (
    <Accordion
      type="multiple"
      value={ids.filter((id) => !closed.includes(id))}
      onValueChange={(open) => setClosed(ids.filter((id) => !open.includes(id)))}
    >
      {entries.map((entry) => (
        <AccordionItem key={entry.logId} value={entry.logId}>
          <AccordionTrigger>
            <StoryEntryTitle>
              {logTitle(entry.kind, entry.character?.name)} <StoryAuthor>{authorName(entry.author)}</StoryAuthor>{' '}
              {isOnlyForViewer(entry) && <Badge icon={<EyeOff aria-hidden />}>{t`Only you`}</Badge>}
            </StoryEntryTitle>
          </AccordionTrigger>
          <AccordionContent>
            <MarkdownText components={textHeadings}>{entry.text}</MarkdownText>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

type StorySessionProps = {
  session: storySession_session$key;
  campaignId: string;
  ref?: Ref<HTMLElement>;
};

// The list renders several times for each page that loads, and parsing the texts of a long campaign again takes seconds.
export const StorySession = memo(function StorySession({ session: sessionRef, campaignId, ref }: StorySessionProps) {
  const { t } = useLingui();
  const { formatDate } = useDateFormat();
  const headingId = useId();
  const { sessionId, title, date, entries } = useFragment(
    graphql`
      fragment storySession_session on StorySession {
        sessionId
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
    <StorySessionRoot ref={ref} aria-labelledby={headingId}>
      <StorySessionHeader>
        <Heading level={2} id={headingId}>
          <Link to={campaignSessionsPath(campaignId, sessionId)}>{title}</Link>
        </Heading>
        {date && <Text color={TextColor.Muted}>{formatDate(parseLocalDateTime(date).toLocalDate())}</Text>}
      </StorySessionHeader>
      {gameMasterLogs.map((log) => (
        <GameMasterLog key={log.logId} log={log} />
      ))}
      {playerEntries.length > 0 && <PlayerEntries entries={playerEntries} />}
      {entries.length === 0 && (
        <StoryLog>
          <Text color={TextColor.Muted}>{t`No entry yet.`}</Text>
          <div>
            <Button asChild size={ControlSize.Small} iconStart={<NotebookPen aria-hidden />}>
              <Link to={newSessionLogPath(campaignId, sessionId)}>{t`Write entry`}</Link>
            </Button>
          </div>
        </StoryLog>
      )}
    </StorySessionRoot>
  );
});
