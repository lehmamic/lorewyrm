import { Book } from 'lucide-react';
import { useState } from 'react';

import { BookCoverBoard, BookCoverRoot, BookCoverTitle } from './book-cover.styled';
import { BookCoverSize } from './book-cover-size';
import { CoverImage } from './cover.styled';
import type { CoverColor } from './cover-color';

export type BookCoverProps = {
  title: string;
  color: CoverColor;
  imageUrl?: string | null;
  size?: BookCoverSize;
  className?: string;
};

export function BookCover({ title, color, imageUrl, size = BookCoverSize.Shelf, className }: BookCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const shownUrl = imageUrl && imageUrl !== failedUrl ? imageUrl : null;

  return (
    <BookCoverRoot $color={color} $size={size} className={className} data-color={color} aria-hidden>
      {shownUrl ? (
        <CoverImage src={shownUrl} alt="" loading="lazy" decoding="async" onError={() => setFailedUrl(shownUrl)} />
      ) : size === BookCoverSize.Shelf ? (
        <BookCoverBoard>
          <BookCoverTitle>{title}</BookCoverTitle>
        </BookCoverBoard>
      ) : (
        <Book />
      )}
    </BookCoverRoot>
  );
}
