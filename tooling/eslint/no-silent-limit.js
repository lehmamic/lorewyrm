import { parse, visit } from 'graphql';

const isNamed =
  (...names) =>
  (selection) =>
    selection.kind === 'Field' && names.includes(selection.name.value);

const saysThereIsMore = (selection) =>
  isNamed('totalCount')(selection) ||
  (isNamed('pageInfo')(selection) && selection.selectionSet.selections.some(isNamed('hasNextPage')));

export const noSilentLimit = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      silent:
        'The server returns only a page of {{ field }}. Read pageInfo.hasNextPage to load the rest, or totalCount to say that there is more.',
    },
  },
  create(context) {
    return {
      TaggedTemplateExpression({ tag, quasi }) {
        if (tag.type !== 'Identifier' || tag.name !== 'graphql') {
          return;
        }
        visit(parse(quasi.quasis[0].value.cooked), {
          Field({ name, directives, selectionSet }) {
            const isPaged = selectionSet?.selections.some(isNamed('nodes', 'edges'));
            const isConnection = directives.some((directive) => directive.name.value === 'connection');
            if (isPaged && !isConnection && !selectionSet.selections.some(saysThereIsMore)) {
              context.report({ node: quasi, messageId: 'silent', data: { field: name.value } });
            }
          },
        });
      },
    };
  },
};
