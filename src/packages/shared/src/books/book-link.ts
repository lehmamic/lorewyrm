import { defaultMarkdownUrlTransform } from '@lorewyrm/design-system';

import { entryIdOfHref } from '../compendium/entry-link';
import type { ImageUrl } from '../images/image-url-context';
import { bookSectionPath } from '../routing/app-path';

export type BookLinkContext = {
  campaignId: string | null;
  bookId: string;
  linkSearch?: string;
  images: ReadonlyArray<{ readonly file: string; readonly imageId: string; readonly campaignId?: string | null }>;
  imageUrl: ImageUrl;
};

const sectionLink = /^section:([^/]+)\/([^/]+)$/;
const imageLink = /^images\/(.+)$/;

export function transformBookUrl(url: string, context: BookLinkContext): string {
  const section = sectionLink.exec(url);

  if (section) {
    return bookSectionPath(context.campaignId, context.bookId, section[1]!, section[2]!, context.linkSearch);
  }

  const file = imageLink.exec(url)?.[1];

  if (file) {
    const image = context.images.find((candidate) => candidate.file === file || candidate.file === decodeURI(file));
    return image ? context.imageUrl(image.imageId, image.campaignId) : '';
  }

  return entryIdOfHref(url) ? url : defaultMarkdownUrlTransform(url);
}
