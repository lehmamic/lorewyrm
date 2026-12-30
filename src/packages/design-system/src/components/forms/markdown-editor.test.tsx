import { redo, undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { act, render, screen } from '@testing-library/react';
import { Activity, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { markdownEditorView, typeInMarkdownEditor } from '../../test/markdown-editor';
import { Field } from './field';
import { focusMarkdownEditor } from './focus-markdown-editor';
import { MarkdownEditor } from './markdown-editor';

function ControlledEditor({ initial = '', onChange }: { initial?: string; onChange?: (value: string) => void }) {
  const [value, setValue] = useState(initial);

  return (
    <Field label="Description" description="Markdown supported" required>
      <MarkdownEditor
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    </Field>
  );
}

describe('MarkdownEditor', () => {
  it('keeps cursor, selection and undo while hidden in an Activity', () => {
    function Kept({ mode }: { mode: 'visible' | 'hidden' }) {
      const [value, setValue] = useState('Hello');

      return (
        <Activity mode={mode}>
          <MarkdownEditor aria-label="Notes" value={value} onChange={setValue} />
        </Activity>
      );
    }
    const { rerender } = render(<Kept mode="visible" />);
    const editor = () => markdownEditorView(screen.getByRole('textbox', { name: 'Notes' }));
    typeInMarkdownEditor(screen.getByRole('textbox', { name: 'Notes' }), ' world');
    act(() => editor().dispatch({ selection: { anchor: 2, head: 4 } }));
    const before = editor();

    rerender(<Kept mode="hidden" />);
    rerender(<Kept mode="visible" />);
    act(() => void focusMarkdownEditor(document.body));
    const { anchorOffset, focusOffset } = document.getSelection()!;
    expect([anchorOffset, focusOffset]).toEqual([2, 4]);

    expect(editor()).not.toBe(before);
    expect(editor().state.selection.main).toMatchObject({ from: 2, to: 4 });
    act(() => void undo(editor()));
    expect(editor().state.doc.toString()).toBe('Hello');
    act(() => void redo(editor()));
    expect(editor().state.doc.toString()).toBe('Hello world');
  });

  it('renders the value as text', () => {
    render(<MarkdownEditor aria-label="Notes" value={'# Title\n\nSome **bold** text'} onChange={() => {}} />);

    const textbox = screen.getByRole('textbox', { name: 'Notes' });
    expect(textbox).toHaveTextContent('# Title');
    expect(textbox).toHaveTextContent('Some **bold** text');
  });

  it('calls onChange when the text changes', () => {
    const onChange = vi.fn();
    render(<ControlledEditor initial="Hello" onChange={onChange} />);

    typeInMarkdownEditor(screen.getByRole('textbox', { name: /Description/ }), ' world');

    expect(onChange).toHaveBeenLastCalledWith('Hello world');
    expect(screen.getByRole('textbox', { name: /Description/ })).toHaveTextContent('Hello world');
  });

  it('takes a new value from outside without calling onChange', () => {
    const onChange = vi.fn();
    const { rerender } = render(<MarkdownEditor aria-label="Notes" value="One" onChange={onChange} />);

    rerender(<MarkdownEditor aria-label="Notes" value="Two" onChange={onChange} />);

    expect(markdownEditorView(screen.getByRole('textbox', { name: 'Notes' })).state.doc.toString()).toBe('Two');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('wires label, description and required state from the field', () => {
    render(<ControlledEditor />);

    const textbox = screen.getByRole('textbox', { name: /Description/ });
    expect(textbox).toHaveAccessibleDescription('Markdown supported');
    expect(textbox).toHaveAttribute('aria-required', 'true');
    expect(textbox).toHaveAttribute('aria-multiline', 'true');
  });

  it('marks the editor invalid', () => {
    render(
      <Field label="Pitch" error="Too long">
        <MarkdownEditor value="" onChange={() => {}} />
      </Field>,
    );

    const textbox = screen.getByRole('textbox', { name: /Pitch/ });
    expect(textbox).toHaveAttribute('aria-invalid', 'true');
    expect(textbox).toHaveAccessibleDescription('Too long');
  });

  it('is read-only when disabled', () => {
    const { rerender } = render(<MarkdownEditor aria-label="Notes" value="Text" onChange={() => {}} disabled />);

    const textbox = screen.getByRole('textbox', { name: 'Notes' });
    expect(textbox).toHaveAttribute('contenteditable', 'false');
    expect(textbox).toHaveAttribute('aria-disabled', 'true');
    expect(markdownEditorView(textbox).state.readOnly).toBe(true);

    rerender(<MarkdownEditor aria-label="Notes" value="Text" onChange={() => {}} />);

    expect(textbox).toHaveAttribute('contenteditable', 'true');
    expect(markdownEditorView(textbox).state.readOnly).toBe(false);
  });

  it('applies extra extensions', () => {
    render(
      <MarkdownEditor
        aria-label="Notes"
        value=""
        onChange={() => {}}
        extensions={EditorView.contentAttributes.of({ 'data-extension': 'yes' })}
      />,
    );

    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveAttribute('data-extension', 'yes');
  });

  it('has no axe violations', async () => {
    const { container } = render(<ControlledEditor initial={'# Heading\n\n- one\n- two'} />);

    await expectNoAxeViolations(container);
  });
});
