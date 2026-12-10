import { resolve } from 'node:path';

import { lingui } from '@lingui/vite-plugin';
import babel, { defineRolldownBabelPreset } from '@rolldown/plugin-babel';
import react from '@vitejs/plugin-react';
import { viteYak } from 'next-yak/vite';
import type { PluginOption } from 'vite';

const repositoryRoot = resolve(import.meta.dirname, '..');

const relayPreset = defineRolldownBabelPreset({
  preset: () => ({ plugins: [['relay', { eagerEsModules: true }]] }),
  rolldown: { filter: { code: 'graphql`' } },
});

export function appPlugins(): PluginOption[] {
  return [
    viteYak({ basePath: repositoryRoot }),
    react(),
    lingui({ configPath: resolve(repositoryRoot, 'lingui.config.ts'), macroTransform: true }) as PluginOption,
    // @rolldown/plugin-babel resolves the rolldown that @lingui/cli pins, not the one inside vite
    babel({ presets: [relayPreset] }) as unknown as PluginOption,
  ];
}
