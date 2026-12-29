import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Combobox, Field } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { campaignSessionsPath } from '../routing/app-path';
import { EncounterLinkField } from './encounter-builder.styled';
import { useLinkEncounterToSessionMutation } from './use-link-encounter-to-session-mutation';

const noSession = 'none';

export type EncounterSessionFieldProps = {
  campaignId: string;
  encounterId: string;
  sessions: readonly { readonly id: string; readonly title: string }[];
  session: { readonly sessionId: string; readonly title: string } | null;
};

export function EncounterSessionField({ campaignId, encounterId, sessions, session }: EncounterSessionFieldProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const { execute, isProcessing } = useLinkEncounterToSessionMutation();

  return (
    <EncounterSessionSelect
      sessions={sessions}
      sessionId={session?.sessionId ?? null}
      disabled={isProcessing}
      onChange={(sessionId) => void execute({ input: { id: encounterId, sessionId }, locale }).catch(showError)}
    >
      {session && <Link to={campaignSessionsPath(campaignId, session.sessionId)}>{t`Open ${session.title}`}</Link>}
    </EncounterSessionSelect>
  );
}

type EncounterSessionSelectProps = {
  sessions: EncounterSessionFieldProps['sessions'];
  sessionId: string | null;
  disabled?: boolean;
  onChange: (sessionId: string | null) => void;
  children?: ReactNode;
};

export function EncounterSessionSelect({
  sessions,
  sessionId,
  disabled,
  onChange,
  children,
}: EncounterSessionSelectProps) {
  const { t } = useLingui();

  return (
    <EncounterLinkField>
      <Field label={t`Session`}>
        <Combobox
          options={[
            { value: noSession, label: t`No session` },
            ...sessions.map(({ id, title }) => ({ value: id, label: title })),
          ]}
          value={sessionId ?? noSession}
          disabled={disabled}
          onValueChange={(next) => onChange(next === noSession ? null : next)}
          placeholder={t`No session`}
          searchPlaceholder={t`Search sessions`}
          emptyText={t`No session found`}
        />
      </Field>
      {children}
    </EncounterLinkField>
  );
}
