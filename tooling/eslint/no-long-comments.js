export const noLongComments = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      jsdoc: 'No JSDoc. Names and types say what the code does.',
      long: 'A comment is one short line that says why. Move longer explanations to the docs or drop them.',
    },
  },
  create(context) {
    const isDirective = ({ value }) => /^\s*(?:eslint|@ts-|@vitest|\/\s*<)/.test(value);

    return {
      Program() {
        const comments = context.sourceCode.getAllComments().filter((comment) => !isDirective(comment));
        comments.forEach((comment, index) => {
          if (comment.type === 'Block' && comment.value.startsWith('*')) {
            context.report({ loc: comment.loc, messageId: 'jsdoc' });
          } else if (comment.loc.start.line !== comment.loc.end.line) {
            context.report({ loc: comment.loc, messageId: 'long' });
          } else if (
            comment.type === 'Line' &&
            comments[index - 1]?.type === 'Line' &&
            comments[index - 1].loc.end.line === comment.loc.start.line - 1
          ) {
            context.report({ loc: comment.loc, messageId: 'long' });
          }
        });
      },
    };
  },
};
