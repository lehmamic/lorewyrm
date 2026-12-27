import { useLingui } from '@lingui/react/macro';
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
    <EncounterLinkField>
      <Field label={t`Session`}>
        <Combobox
          options={[
            { value: noSession, label: t`No session` },
            ...sessions.map(({ id, title }) => ({ value: id, label: title })),
          ]}
          value={session?.sessionId ?? noSession}
          disabled={isProcessing}
          onValueChange={(next) =>
            void execute({
              input: { id: encounterId, sessionId: next === noSession ? null : next },
              locale,
            }).catch(showError)
          }
          placeholder={t`No session`}
          searchPlaceholder={t`Search sessions`}
          emptyText={t`No session found`}
        />
      </Field>
      {session && <Link to={campaignSessionsPath(campaignId, session.sessionId)}>{t`Open ${session.title}`}</Link>}
    </EncounterLinkField>
  );
}
