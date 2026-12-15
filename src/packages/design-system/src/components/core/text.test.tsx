import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Text } from './text';
import { TextElement } from './text-element';
import { TextColor, TextSize } from './text-variant';

describe('Text', () => {
  it('renders a paragraph by default', () => {
    render(<Text>Lore</Text>);

    expect(screen.getByText('Lore').tagName).toBe('P');
  });

  it('renders the requested element', async () => {
    const { container } = render(
      <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted} truncate>
        Long text
      </Text>,
    );

    expect(screen.getByText('Long text').tagName).toBe('SPAN');
    await expectNoAxeViolations(container);
  });
});
