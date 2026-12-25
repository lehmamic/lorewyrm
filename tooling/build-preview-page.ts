import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { build, type InlineConfig, type Plugin } from 'vite';

import { collectBundledPackages, thirdPartyNotices } from './third-party-notices.ts';

const repositoryRoot = resolve(import.meta.dirname, '..');
const pageRoot = join(repositoryRoot, 'src/packages/plugin-preview');
const developmentFolder = join(repositoryRoot, 'src/packages/cli/preview');

function compileRelay(): void {
  const compiler = join(repositoryRoot, 'node_modules/relay-compiler/cli.js');
  const { status, stdout, stderr } = spawnSync(process.execPath, [compiler, '--project', 'shared'], {
    cwd: repositoryRoot,
    encoding: 'utf8',
  });
  if (status !== 0) {
    throw new Error(`The Relay compiler failed:\n${stdout}${stderr}`);
  }
}

function transformCatalogs(keep: (id: string) => boolean): Plugin {
  return {
    name: 'transform-catalogs',
    enforce: 'post',
    transform(code, id) {
      if (!id.endsWith('.po')) {
        return null;
      }
      const catalog = /JSON\.parse\(([\s\S]*)\)/.exec(code);
      if (!catalog) {
        throw new Error(`${id} was not compiled as expected, its messages cannot be filtered.`);
      }
      const messages = JSON.parse(JSON.parse(catalog[1]!) as string) as Record<string, unknown>;
      const kept = Object.fromEntries(Object.entries(messages).filter(([message]) => keep(message)));
      return {
        code: code.replace(catalog[0], () => `JSON.parse(${JSON.stringify(JSON.stringify(kept))})`),
        map: null,
      };
    },
  };
}

function collectQuotedTexts(found: Set<string>): Plugin {
  return {
    name: 'collect-quoted-texts',
    generateBundle(_, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === 'chunk') {
          output.code.match(/(?<=["'`])[^"'`\\\n]{1,200}(?=["'`])/g)?.forEach((text) => found.add(text));
        }
      }
    },
  };
}

export type PreviewPage = { outDir: string; noticesFile?: string; plugins?: Plugin[] };

export async function buildPreviewPage({ outDir, noticesFile, plugins = [] }: PreviewPage): Promise<void> {
  compileRelay();
  const environment = process.env.NODE_ENV;
  // Why: vite would bundle the development build of React, for example when a test calls this.
  process.env.NODE_ENV = 'production';
  const config = (ownPlugins: Plugin[], settings: InlineConfig['build']): InlineConfig => ({
    configFile: join(pageRoot, 'vite.config.ts'),
    root: pageRoot,
    logLevel: 'warn',
    plugins: [...plugins, ...ownPlugins],
    build: settings,
  });
  try {
    // A first build in memory tells which messages and packages are in the page.
    const texts = new Set<string>();
    const packages = new Set<string>();
    await build({
      ...config([transformCatalogs(() => false), collectQuotedTexts(texts), collectBundledPackages(packages)], {
        write: false,
      }),
      worker: { plugins: () => [collectQuotedTexts(texts), collectBundledPackages(packages)] },
    });
    const notices = thirdPartyNotices(packages);
    await build(config([transformCatalogs((message) => texts.has(message))], { outDir }));
    if (noticesFile) {
      writeFileSync(noticesFile, notices);
    }
  } finally {
    if (environment === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = environment;
    }
  }
}

if (process.argv[1] === import.meta.filename) {
  const [outDir, noticesFile] = process.argv.slice(2);
  await buildPreviewPage({ outDir: outDir ? resolve(outDir) : developmentFolder, noticesFile });
  console.log('built the page of lorewyrm plugin preview');
}
