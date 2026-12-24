import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { repositoryRoot } from './paths';

type ThemeColor = { dark: string; light: string };
type Pack = { theme: { tokens: { accent: ThemeColor } } };

const ignoredTint: ThemeColor = { dark: '#7f1010', light: '#d9a441' };

function readBundleFile(file: string): string {
  return readFileSync(join(repositoryRoot, 'src/systems/dnd-2024/dist', file), 'utf8');
}

const manifest = readBundleFile('manifest.json');
const pack = readBundleFile('pack.json');
const { id, version } = JSON.parse(manifest) as { id: string; version: string };
const { theme } = JSON.parse(pack) as Pack;

export const smokeAccent = theme.tokens.accent;

export const smokeRulePlugin = {
  __typename: 'RulePlugin',
  id: `${id}@${version}`,
  systemId: id,
  version,
  manifest,
  script: readBundleFile('system.js'),
  pack,
  theme: JSON.stringify({ ...theme, tokens: { ...theme.tokens, 'surface-tint': ignoredTint } }),
  replacedEntries: [],
};
