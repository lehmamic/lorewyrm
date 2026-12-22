import { useEffect } from 'react';

import { isInSideTools } from '../side-tools/side-tool-elements';

const typingSelector = [
  'input',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="combobox"]',
  '[role="listbox"]',
  '[role="menu"]',
].join(',');
const dialogSelector = '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]';

type SceneKeys = { onTransition: (index: number) => void; onStepBack: () => void };

export function useSceneKeys({ onTransition, onStepBack }: SceneKeys) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
      const isTyping = event.target instanceof Element && event.target.closest(typingSelector) !== null;

      if (
        event.defaultPrevented ||
        event.repeat ||
        hasModifier ||
        isTyping ||
        isInSideTools(event.target) ||
        document.querySelector(dialogSelector) !== null
      ) {
        return;
      }
      if (/^[1-9]$/.test(event.key)) {
        onTransition(Number(event.key) - 1);
      } else if (event.key === 'Backspace') {
        onStepBack();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onStepBack, onTransition]);
}
