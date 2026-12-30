import { focusMarkdownEditor } from '@lorewyrm/design-system';

export const sideToolPanelId = 'side-tool-panel';
export const sideToolPanelSelector = '[data-side-tools]';

export const keepsEscape = { 'data-keeps-escape': '' };
export const takesFocus = { 'data-takes-focus': '' };

export function isKeepingEscape(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[data-keeps-escape]') !== null;
}

export function focusShownTool(content: HTMLElement | null): void {
  const target = content?.querySelector<HTMLElement>(':scope > [data-side-tool]:not([hidden]) [data-takes-focus]');

  if (!target || !focusMarkdownEditor(target)) {
    (target ?? content)?.focus({ preventScroll: true });
  }
}

export function isInSideTool(element: Element, toolId: string): boolean {
  const panel = element.closest(`#${sideToolPanelId}`);

  return panel !== null && panel.querySelector(`[data-side-tool="${toolId}"]:not([hidden])`) !== null;
}

export function sideToolButtonId(toolId: string): string {
  return `side-tool-${toolId}`;
}

export function isInSideTools(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(`${sideToolPanelSelector}, #${sideToolPanelId}`) !== null;
}
