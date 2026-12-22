import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';

import { smokeIds } from './smoke-graphql';
import { expectDetails } from './tool-panel';

type McpConfiguration = { mcpServers: Record<string, { url: string; headers: Record<string, string> }> };
type ToolResult = { content: { text: string }[]; isError: boolean };
type Hit = { commandId: string; title: string; parameters: Record<string, string> };

async function readConfiguration(userDataDir: string): Promise<McpConfiguration> {
  const sessions = join(userDataDir, 'agents', 'sessions');
  const [session] = await readdir(sessions);
  return JSON.parse(await readFile(join(sessions, session!, 'mcp.json'), 'utf8')) as McpConfiguration;
}

export async function steerAppAsAgent(page: Page, userDataDir: string) {
  const { url, headers } = (await readConfiguration(userDataDir)).mcpServers['lorewyrm-app']!;
  const call = async (name: string, input: object = {}) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: input } }),
    });
    const { result } = (await response.json()) as { result: ToolResult };
    return { text: result.content[0]!.text, isError: result.isError };
  };
  const find = async (text: string, command: string) =>
    (JSON.parse((await call('search_commands', { text, command })).text) as { hits: Hit[] }).hits[0]!;
  const run = ({ commandId, parameters }: Pick<Hit, 'commandId' | 'parameters'>) =>
    call('run_command', { command: commandId, parameters });
  const terminal = page.getByRole('textbox', { name: /^Terminal of the session/ });

  expect(JSON.parse((await call('current_view')).text)).toMatchObject({ kind: 'app', campaignId: null });

  const campaign = await find('', 'campaign.switch');
  expect((await run(campaign)).isError).toBe(false);
  await expect(page.getByText(/^Agent: Switch campaign/)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`#/campaigns/${smokeIds.campaign}$`));

  await expect.poll(async () => (await call('list_commands')).text).toContain('campaign.statblocks');
  expect((await call('list_commands')).text).not.toContain('article.create');
  expect(await run({ commandId: 'article.create', parameters: { name: 'Fog' } })).toMatchObject({
    isError: true,
    text: expect.stringContaining('only for the person'),
  });

  await terminal.focus();
  expect((await run(await find('Bandit', 'compendium.open'))).isError).toBe(false);
  const panel = await expectDetails(page, 'Bandit');
  await expect(terminal).toBeFocused();
  expect(JSON.parse((await call('current_view')).text)).toMatchObject({ openEntry: { kind: 'compendium' } });

  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(panel).toBeHidden();
  const dashboard = { commandId: 'navigation.dashboard', parameters: {} };
  expect(await run(dashboard)).toMatchObject({ isError: true, text: expect.stringContaining('took over') });
  await expect(page).toHaveURL(new RegExp(`#/campaigns/${smokeIds.campaign}$`));

  await terminal.focus();
  await page.keyboard.type('go on');
  await page.keyboard.press('Enter');
  expect((await run(dashboard)).isError).toBe(false);
  await expect(page).toHaveURL(/#\/$/);
}
