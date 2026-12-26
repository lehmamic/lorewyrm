import { Ajv2020 } from 'ajv/dist/2020.js';

import { changeConflictErrors } from '@lorewyrm/plugin-api';
import schema from '@lorewyrm/plugin-api/schema/v1.json' with { type: 'json' };

const ajv = new Ajv2020({
  allErrors: true,
  strict: true,
  strictRequired: false,
  allowUnionTypes: true,
  validateFormats: false,
});
ajv.addSchema(schema);

export type SchemaDefinition = keyof typeof schema.$defs;

export function schemaErrors(definition: SchemaDefinition, data: unknown): string[] {
  const validate = ajv.getSchema(`${schema.$id}#/$defs/${definition}`);
  if (!validate) {
    throw new Error(`The schema has no definition ${definition}.`);
  }
  return validate(data)
    ? []
    : [
        ...changeConflictErrors(data),
        ...(validate.errors ?? []).map((error) => `${error.instancePath || '/'} ${error.message ?? 'is invalid'}`),
      ];
}
