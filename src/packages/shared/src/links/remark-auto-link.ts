import { canLink, type LinkRules } from './can-link';
import { entryRefHref, entryRefKey, mentionedEntry } from './entry-ref';
import type { LinkMatcher } from './link-matcher';

type MarkdownNode = {
  type: string;
  value?: string;
  url?: string;
  data?: Record<string, unknown>;
  children?: MarkdownNode[];
};

export type AutoLinkOptions = { match: LinkMatcher; rules: LinkRules };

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

export function remarkAutoLink({ match, rules }: AutoLinkOptions) {
  return (tree: MarkdownNode) => {
    const mentioned = new Set<string>();

    const linked = (text: string): MarkdownNode[] => {
      const nodes: MarkdownNode[] = [];
      let last = 0;

      for (const { start, end, target } of match(text)) {
        const key = entryRefKey(target);
        const isMentioned = [target.id, ...(target.replacedIds ?? [])].some((id) =>
          mentioned.has(entryRefKey({ kind: target.kind, id })),
        );

        if (isMentioned || !canLink(target, rules)) {
          continue;
        }
        mentioned.add(key);
        nodes.push(
          { type: 'text', value: text.slice(last, start) },
          {
            type: 'link',
            url: entryRefHref(target),
            data: { hProperties: { 'data-quiet': 'true' } },
            children: [{ type: 'text', value: text.slice(start, end) }],
          },
        );
        last = end;
      }
      return [...nodes, { type: 'text', value: text.slice(last) }].filter(({ value }) => value !== '');
    };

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
