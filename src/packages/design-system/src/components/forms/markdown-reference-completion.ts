import {
  autocompletion,
  closeCompletion,
  type CompletionContext,
  type CompletionResult,
  completionStatus,
} from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';
import { EditorState, type Extension } from '@codemirror/state';
import { type EditorView, ViewPlugin } from '@codemirror/view';

type SyntaxNode = ReturnType<ReturnType<typeof syntaxTree>['resolveInner']>;

export type MarkdownReference = {
  label: string;
  detail?: string;
  insert: string;
};

export type MarkdownReferenceCompletionOptions = {
  listLabel: string;
  search: (query: string) => readonly MarkdownReference[];
};

const trigger = /(?:(?<![\p{L}\p{N}_.+\-@/\\])@|\[\[)(?:[^\s@[\]][^@[\]]{0,59})?$/u;
const codeNodes = new Set(['CodeText', 'CodeBlock', 'FencedCode', 'InlineCode', 'URL']);

function isInCode({ state, pos }: CompletionContext): boolean {
  for (let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, -1); node; node = node.parent) {
    if (codeNodes.has(node.name)) {
      return true;
    }
  }
  return false;
}

function referenceSource(search: MarkdownReferenceCompletionOptions['search']) {
  return (context: CompletionContext): CompletionResult | null => {
    const match = context.matchBefore(trigger);

    if (!match || isInCode(context)) {
      return null;
    }

    const options = search(match.text.replace(/^(?:@|\[\[)/, ''));

    return options.length === 0
      ? null
      : {
          from: match.from,
          filter: false,
          options: options.map(({ label, detail, insert }) => ({ label, detail, apply: insert })),
        };
  };
}

// Dialogs listen for Escape on the document in the capture phase, so the list has to take the key on the window.
const escapeClosesOnlyTheList = ViewPlugin.fromClass(
  class {
    private readonly window: Window;

    constructor(private readonly view: EditorView) {
      this.window = view.dom.ownerDocument.defaultView ?? window;
      this.window.addEventListener('keydown', this.onKeyDown, { capture: true });
    }

    destroy() {
      this.window.removeEventListener('keydown', this.onKeyDown, { capture: true });
    }

    private readonly onKeyDown = (event: KeyboardEvent) => {
      const isOpen = completionStatus(this.view.state) === 'active';

      if (event.key === 'Escape' && isOpen && this.view.dom.contains(event.target as Node | null)) {
        event.preventDefault();
        event.stopPropagation();
        closeCompletion(this.view);
      }
    };
  },
);

export function markdownReferenceCompletion({ listLabel, search }: MarkdownReferenceCompletionOptions): Extension {
  return [
    EditorState.phrases.of({ Completions: listLabel }),
    autocompletion({ override: [referenceSource(search)], icons: false }),
    escapeClosesOnlyTheList,
  ];
}
