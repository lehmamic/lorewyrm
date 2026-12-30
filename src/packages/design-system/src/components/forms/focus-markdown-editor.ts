import { EditorView } from '@codemirror/view';

// The focus of the browser alone would put the cursor of a restored editor at the start
export function focusMarkdownEditor(container: HTMLElement): boolean {
  const view = EditorView.findFromDOM(container);
  view?.focus();

  return view !== null;
}
