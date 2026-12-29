import { useEffect, useRef } from 'react';

import type { Drafts } from '../details/use-text-drafts';
import type { SecretContent } from './secret-content';

// Into the title when the editor opens, back to the button that opened it when it closes
export function useEditorFocus({ drafts, focusing, focusTaken }: Drafts<SecretContent>, id: string) {
  const trigger = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const isEditing = drafts.has(id);
  const wasEditing = useRef(isEditing);

  useEffect(() => {
    if (wasEditing.current && !isEditing && (document.activeElement ?? document.body) === document.body) {
      trigger.current?.querySelector('button')?.focus();
    }
    wasEditing.current = isEditing;
  }, [isEditing]);

  useEffect(() => {
    if (isEditing && focusing === id) {
      editor.current?.querySelector('input')?.focus();
      focusTaken();
    }
  }, [focusTaken, focusing, id, isEditing]);

  return { trigger, editor };
}
