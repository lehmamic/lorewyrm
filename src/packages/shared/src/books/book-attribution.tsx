import { graphql, useFragment } from 'react-relay';

import type { bookAttribution_book$key } from './__generated__/bookAttribution_book.graphql';
import { AttributionFooter, AttributionSource, AttributionText } from './book-attribution.styled';
import { licenseLabel } from './license-label';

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

  const license = book.license ? licenseLabel(book.license) : null;

  return (
    <AttributionFooter>
      <AttributionSource>
        {book.name}
        {license && ' \u00b7 '}
        {license?.url ? (
          <a href={license.url} target="_blank" rel="license noopener noreferrer">
            {license.label}
          </a>
        ) : (
          license?.label
        )}
      </AttributionSource>
      {book.attribution && <AttributionText>{book.attribution}</AttributionText>}
    </AttributionFooter>
  );
}
