import { useCallback } from 'react';

import { usePlatform } from '../platform/platform-context';

export type BookPosition = { chapterId: string; sectionId: string; heading?: string };

type ReadableChapter = {
  readonly chapterId: string;
  readonly sections: readonly { readonly sectionId: string }[];
};

function positionKey(campaignId: string | null, bookId: string): string {
  return `dm-tool-book-position:${campaignId ?? 'all'}:${bookId}`;
}

export function startPosition(chapters: readonly ReadableChapter[], saved: BookPosition | null): BookPosition | null {
  const positions = chapters.flatMap(({ chapterId, sections }) =>
    sections.map(({ sectionId }) => ({ chapterId, sectionId })),
  );

  return (
    positions.find(({ chapterId, sectionId }) => chapterId === saved?.chapterId && sectionId === saved.sectionId) ??
    positions[0] ??
    null
  );
}

export function useBookPositions(campaignId: string | null) {
  const { storage } = usePlatform();

  return {
    readPosition: useCallback(
      (bookId: string): BookPosition | null => {
        const [chapterId, sectionId] = storage.get(positionKey(campaignId, bookId))?.split('/') ?? [];
        return chapterId && sectionId ? { chapterId, sectionId } : null;
      },
      [storage, campaignId],
    ),
    savePosition: useCallback(
      (bookId: string, { chapterId, sectionId }: BookPosition) =>
        storage.set(positionKey(campaignId, bookId), `${chapterId}/${sectionId}`),
      [storage, campaignId],
    ),
  };
}
