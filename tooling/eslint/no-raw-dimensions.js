const spacing = String.raw`(?:(?:row-|column-)?gap|(?:padding|margin)(?:-(?:top|right|bottom|left|(?:inline|block)(?:-start|-end)?))?)`;
const declaration = new RegExp(String.raw`(?<![\w-])(${spacing}|font-size)\s*:([^;{}]*)`, 'g');
const absoluteLength = /(?<![\w.-])-?(?:\d*\.)?\d+(?:px|rem|pt)\b/;

export const noRawDimensions = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      raw: 'Use a token for {{ property }}, such as var(--space-2) or var(--font-size-sm), instead of {{ value }}.',
    },
  },
  create(context) {
    return {
      TemplateElement(node) {
        for (const match of node.value.raw.matchAll(declaration)) {
          const value = absoluteLength.exec(match[2])?.[0];
          if (value !== undefined) {
            const start = context.sourceCode.getIndexFromLoc(node.loc.start) + 1 + match.index;
            context.report({
              loc: {
                start: context.sourceCode.getLocFromIndex(start),
                end: context.sourceCode.getLocFromIndex(start + match[0].length),
              },
              messageId: 'raw',
              data: { property: match[1], value },
            });
          }
        }
      },
    };
  },
};
