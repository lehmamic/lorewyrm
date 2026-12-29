import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { signInWithBrowser } from '../../src/packages/cli/src/sign-in/sign-in-with-browser.ts';
import { uploadTarget } from '../../src/packages/cli/src/upload/upload-target.ts';
import { createGraphQLClient } from './graphql-client.ts';
import { createImportApi } from './import-api.ts';
import { formatReport, type ImportContext } from './importer.ts';
import { importers } from './importers.ts';
import { describeLanguage, languageOfLocale, parseLanguage } from './language.ts';
import { readPrototype } from './prototype-source.ts';
import { readWiki } from './wiki-source.ts';

const usage = `Usage: npm run import -- --target local|production [--wiki <folder>] [--prototype <folder>] [options]

  --wiki <folder>       content folder of the wiki (Markdown with frontmatter)
  --prototype <folder>  folder "prototype" with data/ and workspace/
  --world <name>        world to import into, default: the title of the wiki or the world of the campaign
  --campaign <id>       campaign of the prototype, repeatable, default: camp:wiederkehr
  --language <code>     language of the source, de or en, default: your language in the app, else en
  --dry-run             signs in and compares, writes nothing

The source wins: changes made in DM Tool to imported articles and stat blocks are overwritten. Use --dry-run to see what would change.`;

async function run(): Promise<void> {
  const { values } = parseArgs({
    options: {
      target: { type: 'string', default: 'local' },
      wiki: { type: 'string' },
      prototype: { type: 'string' },
      world: { type: 'string' },
      language: { type: 'string' },
      campaign: { type: 'string', multiple: true, default: ['camp:wiederkehr'] },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (!values.wiki && !values.prototype) {
    throw new Error(usage);
  }

  const requested = values.language === undefined ? null : parseLanguage(values.language);
  const target = uploadTarget(values.target);
  const wiki = values.wiki ? readWiki(resolve(values.wiki)) : null;
  const prototype = values.prototype ? readPrototype(resolve(values.prototype), values.campaign) : null;

  const accessToken = process.env['DMTOOL_ACCESS_TOKEN'] ?? (await signInWithBrowser(target.issuer)).accessToken;
  const api = createImportApi(createGraphQLClient(target.apiUrl, accessToken));
  const context: ImportContext = {
    api,
    language: requested ?? languageOfLocale(await api.locale()),
    isDryRun: values['dry-run'],
    worldName: values.world?.trim() || null,
    wiki,
    prototype,
    worlds: new Map(),
    campaigns: new Map(),
  };

  const action = context.isDryRun ? 'Comparing with' : 'Importing into';
  console.log(`${action} ${target.apiUrl} in ${describeLanguage(context.language)} …`);
  for (const importer of importers) {
    console.log(formatReport(importer.name, await importer.run(context)));
  }
  console.log(context.isDryRun ? 'Dry run: nothing was written.' : 'Done.');
}

if (process.argv[1] === import.meta.filename) {
  try {
    await run();
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
