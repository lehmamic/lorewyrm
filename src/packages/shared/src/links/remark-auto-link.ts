import { type AutoLinkOptions, linkedParts } from './auto-link';
import { entryRefHref, entryRefKey, mentionedEntry } from './entry-ref';

type MarkdownNode = {
  type: string;
  value?: string;
  url?: string;
  data?: Record<string, unknown>;
  children?: MarkdownNode[];
};

export type { AutoLinkOptions };

const skippedTypes = new Set([
  'heading',
  'link',
  'linkReference',
  'inlineCode',
  'code',
  'image',
  'imageReference',
  'html',
]);

function collectMentions(node: MarkdownNode, mentioned: Set<string>) {
  const entry = (node.type === 'link' || node.type === 'definition') && node.url ? mentionedEntry(node.url) : null;

  if (entry) {
    mentioned.add(entryRefKey(entry));
  }
  node.children?.forEach((child) => collectMentions(child, mentioned));
}

export function remarkAutoLink(options: AutoLinkOptions) {
  return (tree: MarkdownNode) => {
    const mentioned = new Set<string>();

    const linked = (text: string): MarkdownNode[] =>
      linkedParts(text, options, mentioned).map(({ text, target }) =>
        target
          ? {
              type: 'link',
              url: entryRefHref(target),
              data: { hProperties: { 'data-quiet': 'true' } },
              children: [{ type: 'text', value: text }],
            }
          : { type: 'text', value: text },
      );

    const visit = (node: MarkdownNode, isInQuote: boolean) => {
      node.children = node.children?.flatMap((child) => {
        if (child.type === 'text') {
          return linked(child.value ?? '');
        }
        if (!skippedTypes.has(child.type) && !(isInQuote && child.type === 'strong')) {
          visit(child, isInQuote || child.type === 'blockquote');
        }
        return [child];
      });
    };

    collectMentions(tree, mentioned);
    visit(tree, false);
  };
}
