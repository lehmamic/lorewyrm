import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { syntaxHighlighting } from '@codemirror/language';
import { Annotation, Compartment, EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap, placeholder as placeholderExtension } from '@codemirror/view';
import { useEffect, useRef } from 'react';

import { useFieldControl, useFieldLabelId } from './field-context';
import { MarkdownEditorRoot } from './markdown-editor.styled';
import { markdownHighlighter } from './markdown-editor-highlighter';

export type MarkdownEditorProps = {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  minRows?: number;
  invalid?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  extensions?: Extension;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
};

const externalChange = Annotation.define<boolean>();

function contentAttributes(attributes: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(attributes).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
}

export function MarkdownEditor({
  value,
  onChange,
  onBlur,
  placeholder,
  minRows = 3,
  invalid,
  disabled,
  id,
  className,
  extensions,
  ...aria
}: MarkdownEditorProps) {
  const control = useFieldControl({
    id,
    'aria-describedby': aria['aria-describedby'],
    'aria-invalid': invalid ? true : undefined,
    disabled,
  });
  const labelId = useFieldLabelId();
  const isDisabled = Boolean(control.disabled);
  const isInvalid = Boolean(control['aria-invalid']);

  const attributes = contentAttributes({
    id: control.id,
    'aria-label': aria['aria-label'],
    'aria-labelledby': aria['aria-label'] ? undefined : (aria['aria-labelledby'] ?? labelId),
    'aria-describedby': control['aria-describedby'],
    'aria-invalid': isInvalid ? 'true' : undefined,
    'aria-required': control['aria-required'] ? 'true' : undefined,
    'aria-disabled': isDisabled ? 'true' : undefined,
    spellcheck: 'true',
    autocorrect: 'on',
    autocapitalize: 'sentences',
  });
  const attributesKey = JSON.stringify(attributes);

  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onBlurRef = useRef(onBlur);
  const compartments = useRef({
    attributes: new Compartment(),
    editable: new Compartment(),
    placeholder: new Compartment(),
    extensions: new Compartment(),
  });

  useEffect(() => {
    onChangeRef.current = onChange;
    onBlurRef.current = onBlur;
  });

  useEffect(() => {
    const host = hostRef.current;

    if (!host) {
      return;
    }

    const parts = compartments.current;
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          markdown({ codeLanguages: [] }),
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.lineWrapping,
          syntaxHighlighting(markdownHighlighter),
          parts.attributes.of(EditorView.contentAttributes.of(attributes)),
          parts.editable.of(editableExtension(!isDisabled)),
          parts.placeholder.of(placeholder ? placeholderExtension(placeholder) : []),
          parts.extensions.of(extensions ?? []),
          EditorView.updateListener.of((update) => {
            if (
              update.docChanged &&
              !update.transactions.some((transaction) => transaction.annotation(externalChange))
            ) {
              onChangeRef.current(update.state.doc.toString());
            }
          }),
          EditorView.domEventHandlers({
            blur: () => {
              onBlurRef.current?.();
            },
          }),
        ],
      }),
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the view is created once; props are synced below
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    const current = view?.state.doc.toString();

    if (view && current !== value) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
        annotations: externalChange.of(true),
      });
    }
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.current.attributes.reconfigure(EditorView.contentAttributes.of(attributes)),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- attributesKey captures every attribute
  }, [attributesKey]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.current.editable.reconfigure(editableExtension(!isDisabled)),
    });
  }, [isDisabled]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.current.placeholder.reconfigure(placeholder ? placeholderExtension(placeholder) : []),
    });
  }, [placeholder]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.current.extensions.reconfigure(extensions ?? []),
    });
  }, [extensions]);

  return (
    <MarkdownEditorRoot
      ref={hostRef}
      className={className}
      $minRows={minRows}
      data-invalid={isInvalid || undefined}
      data-disabled={isDisabled || undefined}
    />
  );
}

function editableExtension(editable: boolean): Extension {
  return [EditorView.editable.of(editable), EditorState.readOnly.of(!editable)];
}
