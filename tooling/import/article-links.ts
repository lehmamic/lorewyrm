import { posix } from 'node:path';

import { campaignsPath, worldContentPath } from './source-article.ts';

export type ArticleHref = (key: string) => string | null;

const codeOrLink =
  /(```[\s\S]*?```|`[^`\n]*`)|(!?)\[((?:[^[\]\\!]|\\.|!(?!\[)|!?\[[^\]]*\])*)\]\(\s*(<[^>\n]*>|[^()\s]*(?:\([^()\s]*\)[^()\s]*)*)(?:\s+"[^"\n]*")?\s*\)/g;
const notRelative = /^(?:[a-z][a-z0-9+.-]*:|\/|#|$)/i;

export function worldArticleHref(worldId: string, articleId: string): string {
  return `/worlds/${encodeURIComponent(worldId)}/wiki/${encodeURIComponent(articleId)}`;
}

export function campaignArticleHref(campaignId: string, articleId: string): string {
  return `/campaigns/${encodeURIComponent(campaignId)}/articles/${encodeURIComponent(articleId)}`;
}

export function rewriteLinks(
  markdown: string,
  path: string,
  hrefOf: ArticleHref,
): { markdown: string; warnings: string[] } {
  const warnings: string[] = [];

  const rewrite = (text: string): string =>
    text.replace(
      codeOrLink,
      (match: string, code: string | undefined, image: string, label: string, destination: string) => {
        if (code !== undefined) {
          return code;
        }

        const target = destination.replace(/^<(.*)>$/, '$1');
        if (notRelative.test(target)) {
          return match;
        }
        if (image) {
          warnings.push(`The image ${target} was removed.`);
          return '';
        }

        const key = articleKeyOf(target, path);
        const href = key === null ? null : hrefOf(key);
        if (href === null) {
          warnings.push(`The link to ${target} became plain text.`);
          return rewrite(label);
        }
        return `[${rewrite(label)}](${href})`;
      },
    );

  return { markdown: rewrite(markdown), warnings };
}

function articleKeyOf(target: string, path: string): string | null {
  const file = decode(target.replace(/[?#].*$/, ''));
  if (!file.endsWith('.md')) {
    return null;
  }

  const resolved = posix.join(posix.dirname(path), file).slice(0, -'.md'.length);
  if (resolved.startsWith(worldContentPath)) {
    return `world/${resolved.slice(worldContentPath.length)}`;
  }
  return resolved.startsWith(campaignsPath) ? `doc:${resolved.slice(campaignsPath.length)}` : null;
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
