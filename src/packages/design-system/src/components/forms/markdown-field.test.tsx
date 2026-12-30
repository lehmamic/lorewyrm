import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Field } from './field';
import { MarkdownField } from './markdown-field';

function Example({ initial = '', renderPreview }: { initial?: string; renderPreview?: (value: string) => ReactNode }) {
  const [value, setValue] = useState(initial);

  return (
    <Field label="Description">
      <MarkdownField
        value={value}
        onChange={setValue}
        writeLabel="Write"
        previewLabel="Preview"
        modeLabel="Editor mode"
        emptyPreviewText="Nothing to preview"
        hint="Markdown supported"
        renderPreview={renderPreview}
      />
    </Field>
  );
}

describe('MarkdownField', () => {
  it('shows the mode it is given and reports a change', async () => {
    const onModeChange = vi.fn();
    render(
      <MarkdownField
        value="Text"
        onChange={() => {}}
        writeLabel="Write"
        previewLabel="Preview"
        modeLabel="Editor mode"
        emptyPreviewText="Nothing"
        mode="preview"
        onModeChange={onModeChange}
      />,
    );

    await userEvent.click(screen.getByRole('radio', { name: 'Write' }));

    expect(onModeChange).toHaveBeenCalledWith('write');
    expect(screen.getByRole('radio', { name: 'Preview' })).toBeChecked();
  });

  it('switches between writing and preview', async () => {
    const user = userEvent.setup();
    render(<Example initial={'## Chapter one\n\nThe **heroes** meet.'} />);

    expect(screen.getByRole('textbox', { name: /Description/ })).toBeVisible();

    await user.click(screen.getByRole('radio', { name: 'Preview' }));

    expect(screen.getByRole('heading', { level: 2, name: 'Chapter one' })).toBeInTheDocument();
    expect(screen.getByText('heroes', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Description/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Write' }));

    expect(screen.getByRole('textbox', { name: /Description/ })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Chapter one' })).not.toBeInTheDocument();
  });

  it('shows the empty text when there is nothing to preview', async () => {
    const user = userEvent.setup();
    render(<Example initial="   " />);

    await user.click(screen.getByRole('radio', { name: 'Preview' }));

    expect(screen.getByText('Nothing to preview')).toBeInTheDocument();
  });

  it('lets the caller render the preview, but not an empty one', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Example initial="Text" renderPreview={(value) => <p>Own: {value}</p>} />);
    await user.click(screen.getByRole('radio', { name: 'Preview' }));
    expect(screen.getByText('Own: Text')).toBeInTheDocument();
    unmount();

    render(<Example renderPreview={() => <p>Own</p>} />);
    await user.click(screen.getByRole('radio', { name: 'Preview' }));
    expect(screen.getByText('Nothing to preview')).toBeInTheDocument();
  });

  it('has no axe violations in both modes', async () => {
    const user = userEvent.setup();
    const { container } = render(<Example initial={'- one\n- two'} />);

    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('radio', { name: 'Preview' }));

    await expectNoAxeViolations(container);
  });
});
