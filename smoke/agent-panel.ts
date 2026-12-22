import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, type Page } from '@playwright/test';

const panelOf = (page: Page) => page.getByRole('complementary', { name: 'Agent' });

async function askAgent(page: Page, question: string) {
  await expect(page.getByRole('button', { name: 'Search and commands' })).toBeVisible();
  await page.keyboard.press('ControlOrMeta+Shift+P');
  await page.keyboard.type('ask agent');
  await expect(page.getByRole('option', { name: 'Ask agent…' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Ask agent' })).toBeVisible();
  await page.keyboard.type(question);
  await page.keyboard.press('Enter');
}

export async function workInAgentSession(page: Page): Promise<number> {
  const panel = panelOf(page);
  const terminal = panel.locator('.xterm-rows');

  await askAgent(page, 'Plan the next session');
  await expect(terminal).toContainText('started with: Plan the next session');
  await expect(terminal).toContainText('folder: shared-workspace');
  await expect(panel.getByRole('status').filter({ hasText: 'No web, no files' })).toBeVisible();
  const processId = Number(/agent (\d+) started/.exec(await terminal.innerText())?.[1]);
  expect(processId).toBeGreaterThan(0);

  await page.keyboard.type('hello there');
  await page.keyboard.press('Enter');
  await expect(terminal).toContainText('heard: hello there');

  await page.keyboard.press('F6');
  await expect(panel.getByRole('button', { name: 'Close agent' })).toBeFocused();

  return processId;
}

export async function expectShippedSkills(workspace: string) {
  for (const folder of ['.claude', '.agents']) {
    for (const name of ['autor', 'brainstorming', 'charakter', 'dungeon-master']) {
      const skill = await readFile(join(workspace, folder, 'skills', name, 'SKILL.md'), 'utf8');
      expect(skill).toContain(`name: ${name}`);
    }
  }
}

export async function endAndResumeAgentSession(page: Page) {
  const panel = panelOf(page);

  await panel.getByRole('button', { name: 'End', exact: true }).click();
  await expect(panel.getByText('This session has ended.')).toBeVisible();
  await panel.getByRole('button', { name: 'Resume' }).click();
  await expect(panel.locator('.xterm-rows')).toContainText('folder: shared-workspace');
  await expect(panel.getByRole('button', { name: 'End', exact: true })).toBeVisible();
}

export async function expectAgentSettings(page: Page) {
  await expect(page.getByRole('button', { name: /^Claude.*In use/ })).toBeVisible();
  await expect(page.getByText('mira@example.com').first()).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Access to files' })).toHaveText('Off');
  await expect(page.getByRole('switch', { name: 'Web', exact: true })).not.toBeChecked();
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.getByText(/Claude Code answered after/)).toBeVisible();
  await page.getByRole('button', { name: /^Codex/ }).click();
  await expect(page.getByRole('button', { name: 'Install', exact: true })).toBeVisible();
}

export function isRunning(processId: number): boolean {
  try {
    process.kill(processId, 0);
    return true;
  } catch {
    return false;
  }
}
