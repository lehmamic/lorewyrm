import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { markdownEditorView, typeInMarkdownEditor } from '../../test/markdown-editor';
import { Dialog, DialogContent, DialogTitle } from '../overlays/dialog';
import { MarkdownEditor } from './markdown-editor';
import { markdownReferenceCompletion } from './markdown-reference-completion';

const references = ['Adria', 'Port Lantern'].map((label) => ({ label, detail: 'Entry', insert: `[${label}](#x)` }));

const extension = markdownReferenceCompletion({
  listLabel: 'References',
  search: (query) => references.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase())),
});

function Editor({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <MarkdownEditor aria-label="Notes" value={value} onChange={setValue} extensions={extension} />;
}

const textbox = () => screen.getByRole('textbox', { name: 'Notes' });

function typeText(text: string) {
  markdownEditorView(textbox()).focus();
  typeInMarkdownEditor(textbox(), text);
}

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

describe('markdownReferenceCompletion', () => {
  it.each([
    ['@', 'Ask @adr'],
    ['[[', 'Ask [[adr'],
  ])('opens with %s and replaces the trigger with the chosen reference', async (_trigger, text) => {
    const user = userEvent.setup();
    render(<Editor />);
    typeText(text);

    const list = await screen.findByRole('listbox', { name: 'References' });
    expect(list).toHaveTextContent('AdriaEntry');
    expect(list).not.toHaveTextContent('Port Lantern');

    await pause(100);
    await user.keyboard('{Enter}');

    expect(markdownEditorView(textbox()).state.doc.toString()).toBe('Ask [Adria](#x)');
  });

  it('finds names with spaces', async () => {
    render(<Editor />);
    typeText('In @port l');

    expect(await screen.findByRole('option', { name: /Port Lantern/ })).toBeInTheDocument();
  });

  it.each(['mail mira@adr', '`@adr', '```\n@adr', 'no trigger adr', '@ adr'])('stays closed for %j', async (text) => {
    render(<Editor />);
    typeText(text === '`@adr' ? '`@adr`' : text);
    if (text === '`@adr') {
      const view = markdownEditorView(textbox());
      view.dispatch({ selection: { anchor: 5 } });
      view.dispatch({ changes: { from: 5, insert: 'i' }, selection: { anchor: 6 }, userEvent: 'input.type' });
    }
    await pause(250);

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('closes only the list with Escape, not the dialog around it', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent closeLabel="Close" aria-describedby={undefined}>
          <DialogTitle>Edit</DialogTitle>
          <Editor />
        </DialogContent>
      </Dialog>,
    );
    typeText('@adr');
    await screen.findByRole('listbox');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('has no axe violations while the list is open', async () => {
    const { container } = render(<Editor />);
    typeText('@adr');
    await screen.findByRole('listbox');

    await expectNoAxeViolations(container);
  });
});
