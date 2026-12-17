import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { DocumentAside, DocumentLayout, DocumentMain } from './document-layout';

function Example() {
  return (
    <DocumentLayout>
      <DocumentMain>
        <h1>Vesperhold</h1>
        <p>A harbour town.</p>
      </DocumentMain>
      <DocumentAside label="Details">
        <p>Category: Settlement</p>
      </DocumentAside>
    </DocumentLayout>
  );
}

describe('DocumentLayout', () => {
  it('renders the content and the labelled aside', () => {
    render(<Example />);

    expect(screen.getByRole('heading', { name: 'Vesperhold' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Details' })).toHaveTextContent('Category: Settlement');
  });

  it('puts the aside after the main content in the document order', () => {
    render(<Example />);

    const heading = screen.getByRole('heading', { name: 'Vesperhold' });
    const aside = screen.getByRole('complementary', { name: 'Details' });

    expect(heading.compareDocumentPosition(aside) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
