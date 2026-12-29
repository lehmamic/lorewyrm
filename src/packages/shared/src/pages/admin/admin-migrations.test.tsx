import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { pollingInterval } from '../../migrations/use-polling-query';
import { createFixtureApi, type FixtureApiOptions, migrationRunFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

type Run = ReturnType<typeof migrationRunFixture>;

const failedItem = {
  __typename: 'MigrationItem',
  kind: 'CHARACTER',
  subjectId: 'character-7',
  outcome: 'FAILED',
  name: 'Aria',
  message: 'The hook "migrate" failed.',
};

function renderMigrations(path: string, runs: Run[], options: FixtureApiOptions = {}, items: unknown[] = []) {
  const state = { runs };
  const fetchGraphQL = createFixtureApi({
    isAdministrator: true,
    onQuery: (_, variables) => {
      const run = state.runs.find(({ id }) => id === variables.id);
      return {
        migrationRuns: state.runs,
        migrationRun: run ? { __typename: 'MigrationRunDetail', run, items } : null,
      };
    },
    ...options,
  });
  const app = renderApp({ path, fetchGraphQL });

  return { ...app, fetchGraphQL, state, user: userEvent.setup() };
}

describe('AdminMigrations', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists the runs with their reason, status and result', async () => {
    const { container } = renderMigrations('/admin/migrations', [
      migrationRunFixture(),
      migrationRunFixture({
        id: 'run-2',
        trigger: 'CAMPAIGN_UPGRADE',
        campaignName: 'The Sunken Crown',
        targetVersion: '2.0.0',
      }),
    ]);

    const table = within(await screen.findByRole('table', { name: 'Migrations' }));
    expect(table.getByRole('link', { name: 'D&D 2024 1.1.0' })).toHaveAttribute('href', '/admin/migrations/run-1');
    const row = table.getByRole('row', { name: /D&D 2024 1\.1\.0/ });
    expect(row).toHaveTextContent('New version installed');
    expect(row).toHaveTextContent('Finished');
    expect(row).toHaveTextContent('12 converted · 1 failed');
    expect(table.getByRole('row', { name: /2\.0\.0/ })).toHaveTextContent('Confirmed in a campaign: The Sunken Crown');
    await expectNoAxeViolations(container);
  });

  it('says when there are more runs than it shows', async () => {
    renderMigrations(
      '/admin/migrations',
      Array.from({ length: 201 }, (_, index) => migrationRunFixture({ id: `run-${index}` })),
    );

    expect(await screen.findByText('Only the newest 200 runs are shown.')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(201);
  });

  it('says when there was no run yet', async () => {
    renderMigrations('/admin/migrations', []);

    expect(await screen.findByText('No runs yet')).toBeInTheDocument();
  });

  it('is only open to administrators', async () => {
    renderMigrations('/admin/migrations', [migrationRunFixture()], { isAdministrator: false });

    expect(await screen.findByText('Only administrators can open this area')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('follows a run until it is finished and then stops asking', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] });
    const { state, fetchGraphQL } = renderMigrations('/admin/migrations', [migrationRunFixture({ status: 'RUNNING' })]);
    expect(await screen.findByText('Running')).toBeInTheDocument();

    state.runs = [migrationRunFixture()];
    await act(() => vi.advanceTimersByTimeAsync(pollingInterval));
    expect(await screen.findByText('Finished')).toBeInTheDocument();

    const asked = () => fetchGraphQL.mock.calls.filter(([{ query }]) => query.includes('adminMigrationsQuery')).length;
    const before = asked();
    await act(() => vi.advanceTimersByTimeAsync(pollingInterval * 3));
    expect(asked()).toBe(before);
  });
});

describe('AdminMigration', () => {
  const replacementRun = migrationRunFixture({
    trigger: 'REPLACED_ENTRIES',
    causeName: 'lamp-pack',
    targetVersion: '1.1.0',
    replacements: [{ __typename: 'EntryReplacement', from: 'demo:item:candle', to: 'demo:item:lamp' }],
  });

  it('shows the replaced ids, names documents by their kind and says what taking back means', async () => {
    const article = { ...failedItem, kind: 'SESSION_LOG', name: null, message: 'The text is too long.' };
    const { user, container } = renderMigrations('/admin/migrations/run-1', [replacementRun], {}, [article]);

    const ids = within(await screen.findByRole('table', { name: 'Replaced ids' }));
    expect(ids.getByRole('row', { name: /demo:item:candle/ })).toHaveTextContent('demo:item:lamp');
    expect(screen.getByRole('heading', { name: 'lamp-pack 1.1.0' })).toBeInTheDocument();
    expect(screen.getByText('Entry ids replaced')).toBeInTheDocument();
    const row = within(screen.getByRole('table', { name: 'Not converted' })).getByRole('row', {
      name: /The text is too long/,
    });
    expect(row).toHaveTextContent('Session log');
    expect(screen.queryByText('Unnamed character')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Take back' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Take back the replaced ids of lamp-pack 1.1.0?' });
    expect(dialog).toHaveTextContent('12 documents get their old ids back.');
    expect(dialog).toHaveTextContent('this run does not start again');
    await expectNoAxeViolations(document.body);
  });

  it('names a chosen replacement by both entries and says what taking it back means', async () => {
    const run = { ...replacementRun, trigger: 'CHOSEN_REPLACEMENT', causeName: 'Candle', targetVersion: 'Lamp' };
    const { user } = renderMigrations('/admin/migrations/run-1', [run]);

    expect(await screen.findByRole('heading', { name: 'Candle → Lamp' })).toBeInTheDocument();
    expect(screen.getByText('Replacement chosen in the clean up')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Take back' }));

    expect(await screen.findByRole('alertdialog')).toHaveTextContent('The old entry has no replacement then');
  });

  it('names what failed and takes the run back after a confirmation', async () => {
    const run = migrationRunFixture();
    const onMutation = vi.fn(() => ({
      revertMigrationRun: {
        migrationRun: { ...run, status: 'REVERTED', canBeTakenBack: false, revertedAt: '2026-12-02T09:00:00Z' },
        errors: null,
      },
    }));
    const { user, container } = renderMigrations('/admin/migrations/run-1', [run], { onMutation }, [failedItem]);

    const row = await screen.findByRole('row', { name: /Aria/ });
    expect(row).toHaveTextContent('Failed');
    expect(row).toHaveTextContent('The hook "migrate" failed.');
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Take back' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Take back the conversion to D&D 2024 1.1.0?' });
    expect(dialog).toHaveTextContent('12 characters and stat blocks go back');
    expect(onMutation).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Take back the run' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Take back' })).not.toBeInTheDocument());
    expect(onMutation).toHaveBeenCalledWith('useRevertMigrationRunMutation', { id: 'run-1' });
    expect(screen.getAllByText('Taken back').length).toBeGreaterThan(0);
  });

  it('offers no way back when the backups are gone', async () => {
    renderMigrations('/admin/migrations/run-1', [migrationRunFixture({ canBeTakenBack: false })]);

    expect(await screen.findByText(/There is no backup for this run/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Take back' })).not.toBeInTheDocument();
  });

  it('says when a run does not exist', async () => {
    renderMigrations('/admin/migrations/unknown', []);

    expect(await screen.findByText('This run was not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the migrations' })).toHaveAttribute('href', '/admin/migrations');
  });
});
