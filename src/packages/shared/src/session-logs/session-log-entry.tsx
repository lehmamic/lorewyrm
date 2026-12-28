import { useLingui } from '@lingui/react/macro';
import { Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  Badge,
  Card,
  ControlSize,
  Heading,
  HeadingSize,
  highlightElement,
  IconButton,
  Switch,
  Text,
  TextColor,
  TextSize,
  Tone,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useDateFormat } from '../i18n/format-date';
import { MarkdownText } from '../markdown/markdown-text';
import { parseInstant } from '../relay/scalars';
import { useSessionLabels } from '../sessions/use-session-labels';
import type { sessionLogEntry_log$key } from './__generated__/sessionLogEntry_log.graphql';
import { SessionLogEditor } from './session-log-editor';
import { SessionLogKind } from './session-log-kind';
import { SessionLogVisibility, visibilityOf } from './session-log-visibility';
import { LogEntryActions, LogEntryFacts, LogEntryHeader, LogSecret, LogSecretHeader } from './session-logs.styled';
import { useDeleteSessionLogMutation } from './use-delete-session-log-mutation';
import { useRestoreSessionLogMutation } from './use-restore-session-log-mutation';
import { useSessionLogLabels } from './use-session-log-labels';
import { useSetSessionLogReleaseMutation } from './use-set-session-log-release-mutation';
import { useSetSessionLogSecretReleaseMutation } from './use-set-session-log-secret-release-mutation';
import { useUpdateSessionLogMutation } from './use-update-session-log-mutation';

const textHeadings = { h1: 'h5', h2: 'h5', h3: 'h6', h4: 'h6', h5: 'h6' } as const;
const secretHeadings = { h1: 'h6', h2: 'h6', h3: 'h6', h4: 'h6', h5: 'h6' } as const;

type SessionLogEntryProps = {
  log: sessionLogEntry_log$key;
  campaignId: string;
  sessionId: string;
  sessionStatus: string;
  isSelected: boolean;
};

export function SessionLogEntry({
  log: logRef,
  campaignId,
  sessionId,
  sessionStatus,
  isSelected,
}: SessionLogEntryProps) {
  const { t } = useLingui();
  const { formatInstant } = useDateFormat();
  const { personName } = useSessionLabels();
  const { kindLabel, logTitle, visibilityLabel } = useSessionLogLabels();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const [isEditing, setIsEditing] = useState(false);
  const log = useFragment(
    graphql`
      fragment sessionLogEntry_log on SessionLog {
        id
        kind
        text
        secret
        isReleased
        isSecretReleased
        viewerCanEdit
        createdAt
        author {
          displayName
          isViewer
        }
        character {
          characterId
          name
        }
      }
    `,
    logRef,
  );
  const { id, kind, text, secret, viewerCanEdit, character } = log;
  const update = useUpdateSessionLogMutation();
  const release = useSetSessionLogReleaseMutation();
  const secretRelease = useSetSessionLogSecretReleaseMutation();
  const deletion = useDeleteSessionLogMutation(sessionId, id);
  const restoring = useRestoreSessionLogMutation(sessionId);
  const isGameMasterLog = kind === SessionLogKind.GameMaster;
  const isSecretReleased = log.isSecretReleased ?? false;
  const visibility = visibilityOf(log, sessionStatus);
  const isOpenToGroup = visibility === SessionLogVisibility.Group;
  const author = log.author.isViewer ? t`You` : personName(log.author.displayName);
  const label = kindLabel(kind);
  const headingId = `session-log-${id}`;

  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (isSelected && card) {
      card.focus({ preventScroll: true });
      highlightElement(card);
      // Last, so that it wins over the smooth scroll of highlightElement.
      card.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [isSelected]);

  const remove = async () => {
    try {
      await deletion.execute({ input: { id } });
      showUndo({
        title: t`Deleted ${label}`,
        onUndo: () => void restoring.execute({ input: { id } }).catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  if (isEditing) {
    return (
      <Card>
        <SessionLogEditor
          label={t`Edit ${label}`}
          campaignId={campaignId}
          sessionStatus={sessionStatus}
          initialDraft={{
            kind: kind as SessionLogKind,
            character: character ? { id: character.characterId, name: character.name } : null,
            text,
            secret: secret ?? '',
          }}
          isReleased={log.isReleased}
          isSecretReleased={isSecretReleased}
          isProcessing={update.isProcessing}
          onSave={(draft) =>
            update.execute({
              input: {
                id,
                kind: draft.kind,
                text: draft.text,
                secret: isGameMasterLog ? draft.secret : null,
                characterId: draft.character?.id ?? null,
              },
            })
          }
          onClose={() => setIsEditing(false)}
        />
      </Card>
    );
  }

  return (
    <Card
      ref={cardRef}
      role="article"
      aria-labelledby={headingId}
      aria-current={isSelected || undefined}
      tabIndex={isSelected ? -1 : undefined}
    >
      <LogEntryHeader>
        <LogEntryFacts>
          <Heading level={4} size={HeadingSize.Small} id={headingId}>
            {logTitle(kind, character?.name)}
          </Heading>
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {author} · {formatInstant(parseInstant(log.createdAt))}
          </Text>
        </LogEntryFacts>
        <Badge
          tone={isOpenToGroup ? Tone.Success : Tone.Neutral}
          icon={isOpenToGroup ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
        >
          {visibilityLabel(visibility)}
        </Badge>
        {viewerCanEdit && (
          <LogEntryActions>
            <IconButton
              label={t`Edit ${label}`}
              icon={<Pencil aria-hidden />}
              size={ControlSize.Small}
              onClick={() => setIsEditing(true)}
            />
            <IconButton
              label={t`Delete ${label}`}
              icon={<Trash2 aria-hidden />}
              size={ControlSize.Small}
              disabled={deletion.isProcessing}
              onClick={() => void remove()}
            />
          </LogEntryActions>
        )}
      </LogEntryHeader>
      {text && <MarkdownText components={textHeadings}>{text}</MarkdownText>}
      {secret && (
        <LogSecret aria-labelledby={`${headingId}-secret`}>
          <LogSecretHeader>
            <Heading level={5} size={HeadingSize.Small} id={`${headingId}-secret`}>
              {t`Secret part`}
            </Heading>
            {!isSecretReleased && <Badge icon={<EyeOff aria-hidden />}>{t`Only game masters`}</Badge>}
          </LogSecretHeader>
          <MarkdownText components={secretHeadings}>{secret}</MarkdownText>
          {viewerCanEdit && (
            <Switch
              label={t`Players may read the secret part after the session`}
              checked={isSecretReleased}
              disabled={secretRelease.isProcessing}
              onCheckedChange={(isReleased) =>
                void secretRelease.execute({ input: { id, isReleased } }).catch(showError)
              }
            />
          )}
        </LogSecret>
      )}
      {viewerCanEdit && !isGameMasterLog && (
        <Switch
          label={t`Show to the group`}
          checked={log.isReleased}
          disabled={release.isProcessing}
          onCheckedChange={(isReleased) => void release.execute({ input: { id, isReleased } }).catch(showError)}
        />
      )}
    </Card>
  );
}
