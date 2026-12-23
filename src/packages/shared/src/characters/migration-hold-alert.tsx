import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { Alert, Tone } from '@lorewyrm/design-system';

import { MigrationHoldReason } from '../migrations/migration-hold-reason';
import type { migrationHoldAlert_hold$key } from './__generated__/migrationHoldAlert_hold.graphql';

export function MigrationHoldAlert({ hold: holdRef }: { hold: migrationHoldAlert_hold$key | null | undefined }) {
  const { t } = useLingui();
  const hold = useFragment(
    graphql`
      fragment migrationHoldAlert_hold on MigrationHold {
        reason
        targetVersion
      }
    `,
    holdRef ?? null,
  );

  if (!hold) {
    return null;
  }

  const version = hold.targetVersion;
  if (hold.reason === MigrationHoldReason.WaitingForBook) {
    return (
      <Alert
        tone={Tone.Info}
        role="status"
        title={t`This character is not converted to version ${version} of the rules yet`}
        description={t`It uses content from a book that is locked here. You can go on playing with the stored values. Level-up and other changes are locked until the book is open again, then the character is converted when you open it.`}
      />
    );
  }

  return (
    <Alert
      tone={Tone.Warning}
      role="status"
      title={
        hold.reason === MigrationHoldReason.TakenBack
          ? t`The change to version ${version} of the rules was taken back`
          : t`This character could not be converted to version ${version} of the rules`
      }
      description={t`Nothing is lost. You can go on playing with the stored values. Level-up and other changes are locked until another version of the rules is installed, then the character is converted again.`}
    />
  );
}
