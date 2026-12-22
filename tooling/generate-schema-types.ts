import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { compile, type JSONSchema } from 'json-schema-to-typescript';

const schemaPath = join(import.meta.dirname, '../src/packages/plugin-api/schema/v1/system-api.schema.json');
const outputPath = join(import.meta.dirname, '../src/packages/plugin-api/src/v1/schema-types.ts');

export async function generateSchemaTypes(): Promise<string> {
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8')) as JSONSchema;
  const types = await compile(schema, 'SystemApiV1', {
    bannerComment: '// Generated from schema/v1/system-api.schema.json by `npm run schema:types`. Do not edit.',
    additionalProperties: false,
    unreachableDefinitions: true,
    strictIndexSignatures: false,
    ignoreMinAndMaxItems: true,
    style: { singleQuote: true, printWidth: 120 },
  });
  return types.replace(/export type (\w+\d) = \{\n {2}\[k: string\]: unknown;\n\};/g, 'export type $1 = unknown;');
}

if (process.argv[1] === import.meta.filename) {
  writeFileSync(outputPath, await generateSchemaTypes());
}
