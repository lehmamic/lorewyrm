import { graphql, useFragment } from 'react-relay';

import type { bookAttribution_book$key } from './__generated__/bookAttribution_book.graphql';
import { AttributionFooter, AttributionSource, AttributionText } from './book-attribution.styled';
import { LicenseLink } from './license-link';

export function BookAttribution({ book: bookKey }: { book: bookAttribution_book$key }) {
  const book = useFragment(
    graphql`
      fragment bookAttribution_book on ReadableBook {
        name
        isLicensed
        license
        attribution
      }
    `,
    bookKey,
  );

  if (book.isLicensed) {
    return null;
  }

  return (
    <AttributionFooter>
      <AttributionSource>
        {book.name}
        {book.license && (
          <>
            {' \u00b7 '}
            <LicenseLink license={book.license} />
          </>
        )}
      </AttributionSource>
      {book.attribution && <AttributionText>{book.attribution}</AttributionText>}
    </AttributionFooter>
  );
}
