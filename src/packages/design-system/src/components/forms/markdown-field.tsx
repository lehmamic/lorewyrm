import type { Extension } from '@codemirror/state';
import { type ReactNode, useState } from 'react';
import type { Components, Options } from 'react-markdown';

import { ControlSize } from '../core/control-size';
import { MarkdownView } from '../data-display/markdown-view';
import { MarkdownEditor } from './markdown-editor';
import {
  MarkdownFieldEmpty,
  MarkdownFieldHint,
  MarkdownFieldPreview,
  MarkdownFieldRoot,
  MarkdownFieldToolbar,
} from './markdown-field.styled';
import { MarkdownFieldMode } from './markdown-field-mode';
import { SegmentedControl } from './segmented-control';

export type MarkdownFieldProps = {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  writeLabel: string;
  previewLabel: string;
  modeLabel: string;
  emptyPreviewText: ReactNode;
  hint?: ReactNode;
  placeholder?: string;
  minRows?: number;
  invalid?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  defaultMode?: MarkdownFieldMode;
  mode?: MarkdownFieldMode;
  onModeChange?: (mode: MarkdownFieldMode) => void;
  extensions?: Extension;
  remarkPlugins?: Options['remarkPlugins'];
  components?: Components;
  renderPreview?: (value: string) => ReactNode;
};

export function MarkdownField({
  value,
  onChange,
  onBlur,
  writeLabel,
  previewLabel,
  modeLabel,
  emptyPreviewText,
  hint,
  placeholder,
  minRows = 3,
  invalid,
  disabled,
  id,
  className,
  defaultMode = MarkdownFieldMode.Write,
  mode: controlledMode,
  onModeChange,
  extensions,
  remarkPlugins,
  components,
  renderPreview,
}: MarkdownFieldProps) {
  const [ownMode, setOwnMode] = useState<MarkdownFieldMode>(defaultMode);
  const mode = controlledMode ?? ownMode;
  const isPreview = mode === MarkdownFieldMode.Preview;

  return (
    <MarkdownFieldRoot className={className}>
      <MarkdownFieldToolbar>
        <SegmentedControl
          aria-label={modeLabel}
          size={ControlSize.Small}
          value={mode}
          onValueChange={(next) => {
            setOwnMode(next as MarkdownFieldMode);
            onModeChange?.(next as MarkdownFieldMode);
          }}
          options={[
            { value: MarkdownFieldMode.Write, label: writeLabel },
            { value: MarkdownFieldMode.Preview, label: previewLabel },
          ]}
        />
        {hint && <MarkdownFieldHint>{hint}</MarkdownFieldHint>}
      </MarkdownFieldToolbar>
      <div hidden={isPreview}>
        <MarkdownEditor
          id={id}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          minRows={minRows}
          invalid={invalid}
          disabled={disabled}
          extensions={extensions}
        />
      </div>
      {isPreview && (
        <MarkdownFieldPreview $minRows={minRows}>
          {!value.trim() ? (
            <MarkdownFieldEmpty>{emptyPreviewText}</MarkdownFieldEmpty>
          ) : renderPreview ? (
            renderPreview(value)
          ) : (
            <MarkdownView remarkPlugins={remarkPlugins} components={components}>
              {value}
            </MarkdownView>
          )}
        </MarkdownFieldPreview>
      )}
    </MarkdownFieldRoot>
  );
}
