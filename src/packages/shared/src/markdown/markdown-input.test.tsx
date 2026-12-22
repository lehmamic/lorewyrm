import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Field } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../i18n/locale';
import { Providers } from '../test/render-app';
import { MarkdownInput } from './markdown-input';

describe('MarkdownInput', () => {
  it('shows its texts in German', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Providers locale={Locale.German}>
        <Field label="Beschreibung">
          <MarkdownInput value="" onChange={vi.fn()} />
        </Field>
      </Providers>,
    );

    expect(await screen.findByRole('radio', { name: 'Schreiben' })).toBeInTheDocument();
    expect(screen.getByText('Markdown wird unterstützt')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Vorschau' }));

    expect(screen.getByText('Nichts zur Vorschau')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
