import { compendiumQueries, emberDart } from './compendium-fixtures';

export const bookImageId = '0f0e0d0c-0000-4000-8000-000000000001';
export const coverCampaignId = '0f0e0d0c-0000-4000-8000-000000000002';

const sections = [
  {
    chapterId: 'magic',
    chapterTitle: 'Magic',
    sectionId: 'casting',
    title: 'Casting spells',
    text: 'Cast [Ember Dart](entry:dnd-2024:spell:ember-dart), then read [the schools](section:magic/schools).\n\n![A toad](images/toad.png)\n\n![Gone](images/missing.png)',
  },
  {
    chapterId: 'magic',
    chapterTitle: 'Magic',
    sectionId: 'schools',
    title: 'Schools',
    text: '## Fire\n\nEight schools.\n\n### Embers\n\nWarm.\n\n## Mist\n\nCold.',
  },
  { chapterId: 'deep', chapterTitle: 'The deep', sectionId: 'caves', title: 'Caves', text: 'The glimmerpond.' },
];

export const book = {
  __typename: 'ReadableBook',
  bookId: 'dnd-2024:sample-book',
  name: 'Sample Handbook',
  isLicensed: true,
  license: 'proprietary',
  attribution: null as string | null,
  coverImageId: null as string | null,
  coverCampaignId: null as string | null,
  chapters: ['magic', 'deep'].map((chapterId) => ({
    __typename: 'ReadableChapter',
    chapterId,
    title: sections.find((section) => section.chapterId === chapterId)!.chapterTitle,
    sections: sections
      .filter((section) => section.chapterId === chapterId)
      .map(({ sectionId, title }) => ({ __typename: 'ReadableSection', sectionId, title, page: null })),
  })),
};

export const freeRules = {
  ...book,
  name: 'Free Rules',
  isLicensed: false,
  license: 'CC-BY-4.0',
  attribution: 'Written for [Lorewyrm](https://example.com/rules), 10 feet of text.',
};

const linkTo = (index: number) => {
  const target = sections[index];
  return target
    ? { __typename: 'BookSectionLink', chapterId: target.chapterId, sectionId: target.sectionId, title: target.title }
    : null;
};

export const depths = '## 30 feet down\n\nThe lift is 10 feet wide.\n\n## Below\n\nDark.';

export function bookQueries(
  isOpen: boolean,
  campaignId: string | null = 'campaign-1',
  cavesText = 'The glimmerpond.',
  shown = book,
) {
  const texts = sections.map((section) => (section.sectionId === 'caves' ? { ...section, text: cavesText } : section));
  const compendium = compendiumQueries([emberDart]);

  return (name: string, variables: Record<string, unknown>) => {
    const index = sections.findIndex(
      (section) => section.chapterId === variables.chapterId && section.sectionId === variables.sectionId,
    );
    const search = ((variables.search as string | undefined) ?? '').toLowerCase();
    const hits = isOpen ? texts.filter((section) => search && section.text.toLowerCase().includes(search)) : [];

    return {
      ...compendium(name, variables),
      readableBooks: isOpen ? [shown] : [],
      bookSection:
        isOpen && index >= 0
          ? {
              __typename: 'BookSection',
              ...texts[index],
              bookId: book.bookId,
              language: 'en',
              page: 12,
              images: [{ __typename: 'BookSectionImage', file: 'toad.png', imageId: bookImageId, campaignId }],
              previous: linkTo(index - 1),
              next: linkTo(index + 1),
            }
          : null,
      searchBooks: {
        __typename: 'SearchBooksConnection',
        edges: hits.map((section, position) => ({
          cursor: String(position),
          node: {
            __typename: 'BookSearchHit',
            bookId: book.bookId,
            bookName: shown.name,
            chapterId: section.chapterId,
            chapterTitle: section.chapterTitle,
            sectionId: section.sectionId,
            sectionTitle: section.title,
            page: null,
            snippet: section.text,
          },
        })),
        pageInfo: { __typename: 'PageInfo', endCursor: null, hasNextPage: false },
      },
    };
  };
}
