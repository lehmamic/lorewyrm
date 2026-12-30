import GithubSlugger from 'github-slugger';
import type { Nodes } from 'mdast';
import { toString } from 'mdast-util-to-string';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

const parser = unified().use(remarkParse).use(remarkGfm);

// One GitHub slug per heading, in document order, so that index i is the i-th rendered heading.
export function headingSlugs(markdown: string): string[] {
  const slugger = new GithubSlugger();
  const slugs: string[] = [];
  const visit = (node: Nodes) => {
    if (node.type === 'heading') {
      slugs.push(slugger.slug(toString(node, { includeImageAlt: false, includeHtml: false })));
    } else if ('children' in node) {
      node.children.forEach(visit);
    }
  };

  visit(parser.parse(markdown));
  return slugs;
}
