import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Page } from '@playwright/test';

import { repositoryRoot } from './paths';

type Localized = { en: string; de: string };

type Block = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: Localized;
  parts: Record<string, unknown>[];
};

export type PrintPack = {
  entries: { id: string; type: string; description: Localized }[];
  attribution?: Localized;
  sheet: { print: { pages: { width: number; height: number; blocks: Block[] }[] } };
};

export type PrintedCharacter = {
  name: string;
  state: unknown;
  play: unknown;
};

const dist = join(repositoryRoot, 'src/packages/plugin-api/fixtures/plugins/cinder-watch/dist');
const apiPaths = /^\/(graphql|mcp|bff|images|api|signin-oidc|signout-callback-oidc)\b/;

const read = (file: string) => readFileSync(join(dist, file), 'utf8');

export const readPrintPack = () => JSON.parse(read('pack.json')) as PrintPack;

function answers(pack: PrintPack, character: PrintedCharacter): Record<string, unknown> {
  const manifest = JSON.parse(read('manifest.json')) as { id: string; version: string };
  const ruleSystem = { id: manifest.id, name: 'Cinder Watch' };
  const rulePlugin = {
    id: `${manifest.id}@${manifest.version}`,
    systemId: manifest.id,
    version: manifest.version,
    manifest: JSON.stringify(manifest),
    script: read('system.js'),
    pack: JSON.stringify(pack),
    theme: null,
    replacedEntries: [],
  };
  return {
    usePluginSourceQuery: { rulePlugin },
    useUpdateMyPreferencesMutation: { updateMyPreferences: null },
    loadRuleEntriesByIdsQuery: { compendiumEntriesByIds: [] },
    printCharacterPageQuery: {
      character: {
        id: 'character-1',
        name: character.name,
        viewerIsOwner: true,
        state: JSON.stringify(character.state),
        play: JSON.stringify(character.play),
        additions: [],
        ruleSystem,
        rulePlugin,
        rulePluginNeedsClientUpdate: false,
        currentCampaign: null,
        calculation: null,
        lockedOptions: [],
      },
    },
    syncUserPreferencesQuery: {
      myPreferences: {
        theme: null,
        locale: null,
        studioHintDismissed: null,
        measurementSystem: null,
        paperFormat: null,
      },
    },
  };
}

export async function mockPrintApi(page: Page, pack: PrintPack, character: PrintedCharacter) {
  const data = answers(pack, character);
  const unanswered: string[] = [];
  await page.route(
    (url) => apiPaths.test(url.pathname),
    (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === '/bff/user') {
        return route.fulfill({ json: { subject: 'user-1', displayName: 'Mira Stone', email: null } });
      }
      const query = pathname === '/graphql' ? (route.request().postDataJSON() as { query: string }).query : '';
      const name = /^\s*(?:query|mutation)\s+(\w+)/.exec(query)?.[1];
      if (name && name in data) {
        return route.fulfill({ json: { data: data[name] } });
      }
      unanswered.push(name ?? pathname);
      return route.fulfill({ json: { data: null } });
    },
  );
  return unanswered;
}
