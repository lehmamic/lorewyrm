import { defaultMarkdownUrlTransform } from '@lorewyrm/design-system';

import { entryIdOfHref } from '../compendium/entry-link';
import type { ImageUrl } from '../images/image-url-context';
import type { BookPosition } from './book-position';

export type BookImages = {
  images: ReadonlyArray<{ readonly file: string; readonly imageId: string; readonly campaignId?: string | null }>;
  imageUrl: ImageUrl;
};

const sectionLink = /^section:([^/]+)\/([^/]+)$/;
const imageLink = /^images\/(.+)$/;

export function positionOfHref(href: string | undefined): BookPosition | null {
  const [, chapterId, sectionId] = sectionLink.exec(href ?? '') ?? [];

  return chapterId && sectionId ? { chapterId, sectionId } : null;
}

export function transformBookUrl(url: string, { images, imageUrl }: BookImages): string {
  const file = imageLink.exec(url)?.[1];

  if (file) {
    const image = images.find((candidate) => candidate.file === file || candidate.file === decodeURI(file));
    return image ? imageUrl(image.imageId, image.campaignId) : '';
  }

  return positionOfHref(url) || entryIdOfHref(url) ? url : defaultMarkdownUrlTransform(url);
}
