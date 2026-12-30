import { join } from 'node:path';

import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { beforeAll, describe, expect, it } from 'vitest';

const repositoryRoot = join(import.meta.dirname, '../..');
const eslint = new ESLint({ cwd: repositoryRoot, overrideConfig: tseslint.configs.disableTypeChecked });

const component = 'src/packages/shared/src/app/app-root.tsx';
const styled = 'src/packages/shared/src/app/app-root.styled.tsx';
const pluginDisplay = 'src/packages/shared/src/plugin-display/plugin-display.tsx';
const traceImport = "export { traceEntries } from '@lorewyrm/plugin-api';";
const mutationHook = 'src/packages/shared/src/preferences/use-update-my-preferences-mutation.ts';
const webComponent = 'src/web/src/auth/use-bff-session.ts';
const shownMessage = 'export const a = (e: unknown) => (e instanceof MutationError ? e.message : null);';
const plugin = 'src/packages/plugin-api/fixtures/plugins/mausritter/src/system.ts';
const studioMain = 'src/studio/src/main/index.ts';
const serviceWorker = 'src/web/src/service-worker/app-updates.ts';

async function messagesFor(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: join(repositoryRoot, file) });
  return result!.messages.map(({ ruleId, message }) => `${ruleId}: ${message}`);
}

describe('the lint rules of this repository', () => {
  beforeAll(() => messagesFor(component, ''), 60_000);

  it.each([
    ['Date', component, 'export const now = new Date();', 'js-joda'],
    ['search parameters', component, "export { useSearchParams } from 'react-router';", 'useUrlState'],
    ['fetching past Relay', component, "void fetch('/graphql');", 'through Relay'],
    ['asking before deleting', component, "confirm('Delete?');", 'useUndoToast'],
    ['a stored query policy', component, "useLazyLoadQuery(q, {}, { fetchPolicy: 'network-only' });", 'useFreshQuery'],
    [
      'a stored query that asks again',
      component,
      "function useA() {\n  return useLazyLoadQuery(q, {}, { fetchPolicy: 'store-and-network' });\n}",
      'useRevisitedQuery',
    ],
    [
      'a stored query that asks again on a condition',
      component,
      "useLazyLoadQuery(q, {}, { fetchPolicy: a ? 'store-and-network' : 'store-only', fetchKey });",
      'useRevisitedQuery',
    ],
    ['a preloaded query', component, 'usePreloadedQuery(q, r);', 'useLazyLoadQuery'],
    ['a TypeScript enum', component, 'export enum Size { Small }', 'Build an enum'],
    ['an inline style', component, 'export const a = <p style={{ gap: 1 }} />;', 'inline styles'],
    ['a native select', component, 'export const a = <select />;', 'Select or Combobox'],
    ['a native date input', component, 'export const a = <input type="date" />;', 'DatePicker'],
    ['a styled component beside its file', component, "export { styled } from 'next-yak';", 'styled.tsx'],
    ['a mutation without its hook', component, 'useMutation(m);', 'use<Name>Mutation'],
    ['an abbreviated name', styled, 'export const IconBtn = 1;', 'abbreviate'],
    ['the message of an error on a page', component, shownMessage, 'useErrorMessage'],
    ['the message of an error in the web app', webComponent, shownMessage, 'useErrorMessage'],
    ['the message of an error in a mutation hook', mutationHook, shownMessage, 'useErrorMessage'],
    [
      'the message of an error behind a condition',
      component,
      'export function a(e: unknown) {\n  if (e instanceof Error) {\n    show(e.message);\n  }\n}',
      'useErrorMessage',
    ],
    ['a raw color', styled, 'export const color = `color: #ff0000;`;', 'color token'],
    ['a raw space', styled, 'export const a = `padding: var(--space-2) 12px;`;', 'Use a token for padding'],
    ['a raw gap', styled, 'export const a = `\n  row-gap: 0.5rem;\n`;', 'Use a token for row-gap'],
    ['a raw font size', styled, 'export const a = `font-size: 14px;`;', 'Use a token for font-size'],
    ['a service worker in the Studio', studioMain, 'export const a = navigator.serviceWorker;', 'Studio gets none'],
    ['a service worker in a shared page', component, 'export const a = navigator.serviceWorker;', 'Studio gets none'],
    ['a service worker elsewhere in the web app', webComponent, 'export const a = navigator.serviceWorker;', 'none'],
    ['a date beside the service worker', serviceWorker, 'export const now = new Date();', 'js-joda'],
    ['a random number in a plugin', plugin, 'export const roll = Math.random();', 'host.dice'],
    ['a renderer with Node', studioMain, 'export const a = { nodeIntegration: true };', 'nodeIntegration off'],
    [
      'a renderer without isolation',
      studioMain,
      'export const a = { contextIsolation: false };',
      'contextIsolation on',
    ],
    ['tracing without the levels of the pack', component, traceImport, 'rule-engine/character-entries'],
    ['tracing without the levels in a styled file', styled, traceImport, 'rule-engine/character-entries'],
    ['tracing without the levels beside a plugin', pluginDisplay, traceImport, 'rule-engine/character-entries'],
    [
      'the whole plugin API, which holds the trace',
      component,
      "export * as api from '@lorewyrm/plugin-api';",
      'rule-engine/character-entries',
    ],
    [
      'a page of a list that hides the rest',
      component,
      'graphql`query appRootQuery { compendiumEntries(first: 50) { nodes { id } } }`;',
      'totalCount to say that there is more',
    ],
    [
      'a page of a list that loads more but not to its end',
      component,
      'graphql`query appRootQuery { compendiumEntries(first: 50) { pageInfo { endCursor } nodes { id } } }`;',
      'totalCount to say that there is more',
    ],
    ['JSDoc', component, '/** Adds. */\nexport const a = 1;', 'No JSDoc'],
    ['a long comment', component, '// First line\n// second line\nexport const a = 1;', 'one short line'],
  ])('reject %s', async (_, file, code, message) => {
    expect((await messagesFor(file, code)).join('\n')).toContain(message);
  });

  it('allow the trace of the plugin API only where the levels are passed on', async () => {
    expect(await messagesFor('src/packages/shared/src/rule-engine/character-entries.ts', `${traceImport}\n`)).toEqual(
      [],
    );
    expect(await messagesFor(component, "export { choiceKey } from '@lorewyrm/plugin-api';\n")).toEqual([]);
  });

  it('allow the service worker of the web app where it belongs', async () => {
    for (const file of [serviceWorker, 'src/web/service-worker/app-worker.ts']) {
      expect(await messagesFor(file, 'export const a = navigator.serviceWorker;\n')).toEqual([]);
    }
  });

  it.each(['totalCount nodes { id }', 'pageInfo { hasNextPage } edges { node { id } }'])(
    'allow a page of a list that reads %s',
    async (fields) => {
      const code = `graphql\`query appRootQuery { compendiumEntries(first: 50) { ${fields} } }\`;\n`;
      expect(await messagesFor(component, code)).not.toContainEqual(expect.stringContaining('no-silent-limit'));
    },
  );

  it('allow a mutation in its hook, a styled component in its file and one short comment', async () => {
    expect(
      await messagesFor(mutationHook, 'export const useSaveMutation = () => useMutation(m);\n'),
    ).not.toContainEqual(expect.stringContaining('use<Name>Mutation'));
    expect(await messagesFor(styled, "export { styled } from 'next-yak';\n")).toEqual([]);
    expect(await messagesFor(styled, 'export const a = `margin: 0 auto; width: 12px; font-size: 0.9em;`;\n')).toEqual(
      [],
    );
    expect(await messagesFor('src/packages/shared/src/relay/scalars.test.ts', shownMessage)).not.toContainEqual(
      expect.stringContaining('useErrorMessage'),
    );
    expect(
      await messagesFor(component, "useLazyLoadQuery(q, {}, { fetchPolicy: 'store-or-network' });\n"),
    ).not.toContainEqual(expect.stringContaining('useRevisitedQuery'));
    expect(await messagesFor(component, '// Why: one line\nexport const a = 1;\n')).toEqual([]);
  });
});
