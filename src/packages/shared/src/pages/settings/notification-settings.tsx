import { useLingui } from '@lingui/react/macro';
import { useCallback, useId, useMemo } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import {
  Button,
  ControlSize,
  SettingRow,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  Skeleton,
  Switch,
} from '@lorewyrm/design-system';

import { NotificationKind } from '../../notifications/notification-kind';
import { useUpdateMyPreferencesMutation } from '../../preferences/use-update-my-preferences-mutation';
import { QueryBoundary } from '../../relay/query-boundary';
import { useFreshQuery } from '../../relay/use-fresh-query';
import { useQueuedValues } from '../../relay/use-queued-values';
import type { notificationSettingsQuery } from './__generated__/notificationSettingsQuery.graphql';

const mailsQuery = graphql`
  query notificationSettingsQuery {
    myPreferences {
      mutedMails
    }
  }
`;

const mailKinds = [
  NotificationKind.SessionCreated,
  NotificationKind.PollOpened,
  NotificationKind.DateFixed,
  NotificationKind.SessionMoved,
  NotificationKind.SessionCancelled,
];

function useMailSwitches() {
  const environment = useRelayEnvironment();
  const { execute } = useUpdateMyPreferencesMutation();
  const { mutedMails } = useFreshQuery<notificationSettingsQuery>(mailsQuery, {}).myPreferences;
  const saved = useMemo(
    () => new Map<string, boolean>(mailKinds.map((kind) => [kind, !mutedMails.includes(kind)])),
    [mutedMails],
  );

  const loadMuted = useCallback(async () => {
    const response = await fetchQuery<notificationSettingsQuery>(environment, mailsQuery, {}).toPromise();
    if (!response) {
      throw new Error('The preferences were not loaded.');
    }
    return response.myPreferences.mutedMails;
  }, [environment]);
  const load = useCallback(async (key: string) => !(await loadMuted()).some((kind) => kind === key), [loadMuted]);

  const save = useCallback(
    async (key: string, isOn: boolean) => {
      const others = (await loadMuted()).filter((kind) => kind !== key);
      const muted = mailKinds.filter((kind) => kind === key && !isOn);
      await execute({ input: { mutedMails: [...others, ...muted] } });
    },
    [execute, loadMuted],
  );

  return useQueuedValues(saved, save, load);
}

function MailSwitch({
  label,
  hint,
  isOn,
  onChange,
}: {
  label: string;
  hint: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  const labelId = useId();

  return (
    <SettingRow label={label} hint={hint} labelId={labelId}>
      <Switch aria-labelledby={labelId} checked={isOn} onCheckedChange={onChange} />
    </SettingRow>
  );
}

function MailSwitches() {
  const { t } = useLingui();
  const { values, change } = useMailSwitches();
  const rows = [
    { kind: NotificationKind.SessionCreated, label: t`New sessions`, hint: t`A session is planned with a date.` },
    { kind: NotificationKind.PollOpened, label: t`Date polls`, hint: t`You can vote on the date of a session.` },
    { kind: NotificationKind.DateFixed, label: t`Fixed dates`, hint: t`A session without a date gets one.` },
    { kind: NotificationKind.SessionMoved, label: t`Moved sessions`, hint: t`A session gets another date.` },
    {
      kind: NotificationKind.SessionCancelled,
      label: t`Cancelled sessions`,
      hint: t`A session or its date poll is cancelled.`,
    },
  ];

  return rows.map(({ kind, label, hint }) => (
    <MailSwitch
      key={kind}
      label={label}
      hint={hint}
      isOn={values.get(kind) ?? true}
      onChange={(isOn) => change(kind, () => isOn)}
    />
  ));
}

export function NotificationSettings() {
  const { t } = useLingui();

  return (
    <SettingsSection
      title={t`Notifications`}
      description={t`Choose which news also reaches you by mail, at the address of your account. Several changes within a few minutes come as one mail. Notifications in the app always arrive.`}
    >
      <QueryBoundary
        fallback={
          <SettingsSectionBody>
            {mailKinds.map((kind) => (
              <Skeleton key={kind} height="var(--space-8)" />
            ))}
          </SettingsSectionBody>
        }
        errorFallback={(retry) => (
          <SettingsSectionFooter hint={<span role="alert">{t`Your choice of mails could not be loaded.`}</span>}>
            <Button size={ControlSize.Small} onClick={retry}>{t`Try again`}</Button>
          </SettingsSectionFooter>
        )}
      >
        <MailSwitches />
      </QueryBoundary>
    </SettingsSection>
  );
}
