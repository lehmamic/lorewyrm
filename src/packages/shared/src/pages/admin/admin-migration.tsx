import { useLingui } from '@lingui/react/macro';
import { CircleCheck, FileQuestion } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link, useParams } from 'react-router';

import {
  Button,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  EmptyState,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../../feedback/use-error-toast';
import { useDateFormat } from '../../i18n/format-date';
import { MigrationRunBadge } from '../../migrations/migration-run-badge';
import { isActiveRun, MigrationRunStatus } from '../../migrations/migration-run-status';
import { RevertMigrationRunDialog } from '../../migrations/revert-migration-run-dialog';
import { chosenReplacement, runTitle } from '../../migrations/run-title';
import { useMigrationLabels } from '../../migrations/use-migration-labels';
import { usePollingQuery } from '../../migrations/use-polling-query';
import { useRevertMigrationRunMutation } from '../../migrations/use-revert-migration-run-mutation';
import { parseInstant } from '../../relay/scalars';
import { adminMigrationsPath } from '../../routing/app-path';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminMigrationQuery, adminMigrationQuery$data } from './__generated__/adminMigrationQuery.graphql';

type RunDetail = NonNullable<adminMigrationQuery$data['migrationRun']>;

function RunFacts({ run }: { run: RunDetail['run'] }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const { formatInstant } = useDateFormat();
  const { triggerLabel, resultLabel } = useMigrationLabels();
  const revert = useRevertMigrationRunMutation();
  const title = runTitle(run);
  const replacesEntries = run.replacements.length > 0;
  const until = run.backupsUntil ? formatInstant(parseInstant(run.backupsUntil)) : null;
  const facts = [
    { term: t`Reason`, details: triggerLabel(run.trigger) },
    ...(replacesEntries ? [{ term: t`Rule system`, details: run.ruleSystemName }] : []),
    ...(run.campaignName ? [{ term: t`Campaign`, details: run.campaignName }] : []),
    { term: t`Status`, details: <MigrationRunBadge status={run.status} failed={run.counts.failed} /> },
    { term: t`Result`, details: isActiveRun(run) ? '–' : resultLabel(run.counts) },
    { term: t`Started`, details: formatInstant(parseInstant(run.createdAt)) },
    ...(run.finishedAt ? [{ term: t`Finished`, details: formatInstant(parseInstant(run.finishedAt)) }] : []),
    ...(run.revertedAt ? [{ term: t`Taken back`, details: formatInstant(parseInstant(run.revertedAt)) }] : []),
  ];
  const isPastBackup = run.status === MigrationRunStatus.Completed && run.counts.migrated > 0 && !run.canBeTakenBack;

  return (
    <SettingsSection title={title} description={<Link to={adminMigrationsPath}>{t`All migrations`}</Link>}>
      <SettingsSectionBody>
        <DescriptionList>
          {facts.map(({ term, details }) => (
            <DescriptionItem key={term}>
              <DescriptionTerm>{term}</DescriptionTerm>
              <DescriptionDetails>{details}</DescriptionDetails>
            </DescriptionItem>
          ))}
        </DescriptionList>
        {isPastBackup && t`There is no backup for this run, so it cannot be taken back.`}
      </SettingsSectionBody>
      {run.canBeTakenBack && (
        <SettingsSectionFooter hint={until && t`The backups are kept until ${until}.`}>
          <RevertMigrationRunDialog
            title={title}
            migrated={run.counts.migrated}
            isProcessing={revert.isProcessing}
            replacesEntries={replacesEntries}
            isChosen={run.trigger === chosenReplacement}
            onConfirm={() => void revert.execute({ id: run.id }).catch(showError)}
          />
        </SettingsSectionFooter>
      )}
    </SettingsSection>
  );
}

function ReplacedIds({ replacements }: { replacements: RunDetail['run']['replacements'] }) {
  const { t } = useLingui();

  return (
    <SettingsSection
      title={t`Replaced ids`}
      description={t`The run writes the new id wherever a reference still names the old one.`}
    >
      <Table aria-label={t`Replaced ids`}>
        <TableHeader>
          <TableRow>
            <TableHead>{t`Old id`}</TableHead>
            <TableHead>{t`New id`}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {replacements.map(({ from, to }) => (
            <TableRow key={from}>
              <TableCell>{from}</TableCell>
              <TableCell>{to}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </SettingsSection>
  );
}

function RunItems({ items, replacesEntries }: { items: RunDetail['items']; replacesEntries: boolean }) {
  const { t } = useLingui();
  const { kindLabel, outcomeLabel } = useMigrationLabels();

  return (
    <SettingsSection
      title={t`Not converted`}
      description={t`What kept its former state in this run, and what was changed after it.`}
    >
      {items.length === 0 ? (
        <SettingsSectionBody>
          <EmptyState icon={<CircleCheck />} title={t`Nothing was left out`} />
        </SettingsSectionBody>
      ) : (
        <Table aria-label={t`Not converted`}>
          <TableHeader>
            <TableRow>
              <TableHead>{t`Name`}</TableHead>
              <TableHead>{t`Type`}</TableHead>
              <TableHead>{t`Result`}</TableHead>
              <TableHead>{t`Message`}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={`${item.kind}:${item.subjectId}`}>
                <TableCell>{item.name ?? (replacesEntries ? kindLabel(item.kind) : t`Unnamed character`)}</TableCell>
                <TableCell>{kindLabel(item.kind)}</TableCell>
                <TableCell>{outcomeLabel(item.outcome)}</TableCell>
                <TableCell>{item.message ?? '–'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SettingsSection>
  );
}

function MigrationDetail({ runId }: { runId: string }) {
  const { t } = useLingui();
  const { migrationRun } = usePollingQuery<adminMigrationQuery>(
    graphql`
      query adminMigrationQuery($id: ID!) {
        migrationRun(id: $id) {
          run {
            id
            ruleSystemId
            ruleSystemName
            targetVersion
            causeName
            replacements {
              from
              to
            }
            trigger
            status
            campaignName
            createdAt
            finishedAt
            backupsUntil
            revertedAt
            canBeTakenBack
            counts {
              migrated
              failed
              waiting
              reverted
              changedSince
            }
          }
          items {
            kind
            subjectId
            outcome
            name
            message
          }
        }
      }
    `,
    { id: runId },
    (data) => Boolean(data.migrationRun && isActiveRun(data.migrationRun.run)),
  );

  if (!migrationRun) {
    return (
      <EmptyState
        icon={<FileQuestion />}
        title={t`This run was not found`}
        action={
          <Button asChild>
            <Link to={adminMigrationsPath}>{t`Back to the migrations`}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <RunFacts run={migrationRun.run} />
      {migrationRun.run.replacements.length > 0 && <ReplacedIds replacements={migrationRun.run.replacements} />}
      {!isActiveRun(migrationRun.run) && (
        <RunItems items={migrationRun.items} replacesEntries={migrationRun.run.replacements.length > 0} />
      )}
    </>
  );
}

export function AdminMigration() {
  const { runId = '' } = useParams();

  return (
    <PageQueryBoundary key={runId}>
      <MigrationDetail runId={runId} />
    </PageQueryBoundary>
  );
}
