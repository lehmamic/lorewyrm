import { EditorView } from '@codemirror/view';
import { act } from '@testing-library/react';

export function installEditorTestPolyfills() {
  const emptyRects = () =>
    ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as unknown as DOMRectList;
  const emptyRect = () => new DOMRect(0, 0, 0, 0);

  Range.prototype.getClientRects ??= emptyRects;
  Range.prototype.getBoundingClientRect ??= emptyRect;
}

export function markdownEditorView(element: Element): EditorView {
  const editor = element.closest('.cm-editor') ?? element.querySelector('.cm-editor');
  const view = editor ? EditorView.findFromDOM(editor as HTMLElement) : null;

  if (!view) {
    throw new Error('No markdown editor found');
  }

  return view;
}

export function typeInMarkdownEditor(element: Element, text: string) {
  const view = markdownEditorView(element);

  act(() => {
    view.dispatch({
      changes: { from: view.state.doc.length, insert: text },
      selection: { anchor: view.state.doc.length + text.length },
      userEvent: 'input.type',
    });
  });
}

export function replaceMarkdownEditorText(element: Element, text: string) {
  const view = markdownEditorView(element);

  act(() => {
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, userEvent: 'input' });
  });
}
