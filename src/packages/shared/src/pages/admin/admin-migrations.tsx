import { useLingui } from '@lingui/react/macro';
import { RefreshCw } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import {
  EmptyState,
  SettingsSection,
  SettingsSectionBody,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowAction,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';

import { useDateFormat } from '../../i18n/format-date';
import { MigrationRunBadge } from '../../migrations/migration-run-badge';
import { isActiveRun } from '../../migrations/migration-run-status';
import { runTitle } from '../../migrations/run-title';
import { useMigrationLabels } from '../../migrations/use-migration-labels';
import { usePollingQuery } from '../../migrations/use-polling-query';
import { parseInstant } from '../../relay/scalars';
import { adminMigrationPath } from '../../routing/app-path';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminMigrationsQuery } from './__generated__/adminMigrationsQuery.graphql';

const visibleRuns = 200;

function MigrationTable() {
  const { t } = useLingui();
  const { formatInstant } = useDateFormat();
  const { triggerLabel, resultLabel } = useMigrationLabels();
  const { migrationRuns } = usePollingQuery<adminMigrationsQuery>(
    graphql`
      query adminMigrationsQuery {
        migrationRuns(first: 201) {
          id
          ruleSystemId
          ruleSystemName
          targetVersion
          causeName
          trigger
          status
          campaignName
          createdAt
          counts {
            migrated
            failed
            waiting
            reverted
            changedSince
          }
        }
      }
    `,
    {},
    (data) => data.migrationRuns.some(isActiveRun),
  );

  if (migrationRuns.length === 0) {
    return (
      <SettingsSectionBody>
        <EmptyState
          icon={<RefreshCw />}
          title={t`No runs yet`}
          description={t`A run appears here when a new version of a rule system is installed or confirmed, or when entries get new ids.`}
        />
      </SettingsSectionBody>
    );
  }

  return (
    <>
      <Table aria-label={t`Migrations`}>
        <TableHeader>
          <TableRow>
            <TableHead>{t`Version`}</TableHead>
            <TableHead>{t`Reason`}</TableHead>
            <TableHead>{t`Status`}</TableHead>
            <TableHead>{t`Result`}</TableHead>
            <TableHead>{t`Started`}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {migrationRuns.slice(0, visibleRuns).map((run) => (
            <TableRow key={run.id} interactive>
              <TableCell>
                <TableRowAction asChild>
                  <Link to={adminMigrationPath(run.id)}>{runTitle(run)}</Link>
                </TableRowAction>
              </TableCell>
              <TableCell>
                {run.campaignName ? `${triggerLabel(run.trigger)}: ${run.campaignName}` : triggerLabel(run.trigger)}
              </TableCell>
              <TableCell>
                <MigrationRunBadge status={run.status} failed={run.counts.failed} />
              </TableCell>
              <TableCell>{isActiveRun(run) ? '–' : resultLabel(run.counts)}</TableCell>
              <TableCell>{formatInstant(parseInstant(run.createdAt))}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {migrationRuns.length > visibleRuns && (
        <SettingsSectionBody>
          <Text size={TextSize.Small} color={TextColor.Muted}>{t`Only the newest ${visibleRuns} runs are shown.`}</Text>
        </SettingsSectionBody>
      )}
    </>
  );
}

export function AdminMigrations() {
  const { t } = useLingui();

  return (
    <SettingsSection
      title={t`Migrations`}
      description={t`Characters and stat blocks are converted to every new version of their rule system, and references are rewritten when entries get new ids. Open a run to see what failed or to take it back within 30 days.`}
    >
      <PageQueryBoundary>
        <MigrationTable />
      </PageQueryBoundary>
    </SettingsSection>
  );
}
