import { BookCover, type BookCoverSize } from '@lorewyrm/design-system';

import { useImageUrl } from '../images/image-url-context';
import { bookCoverColor } from './book-cover-color';

export type BookCoverPictureProps = {
  bookId: string;
  name: string;
  coverImageId: string | null | undefined;
  coverCampaignId?: string | null;
  size: BookCoverSize;
};

export function BookCoverPicture({ bookId, name, coverImageId, coverCampaignId, size }: BookCoverPictureProps) {
  const imageUrl = useImageUrl();

  return (
    <BookCover
      title={name}
      color={bookCoverColor(bookId)}
      imageUrl={coverImageId ? imageUrl(coverImageId, coverCampaignId) : null}
      size={size}
    />
  );
}
