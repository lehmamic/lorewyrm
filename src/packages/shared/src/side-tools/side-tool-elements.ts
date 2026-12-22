export const sideToolPanelId = 'side-tool-panel';
export const sideToolPanelSelector = '[data-side-tools]';

export function sideToolButtonId(toolId: string): string {
  return `side-tool-${toolId}`;
}

export function isInSideTools(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(`${sideToolPanelSelector}, #${sideToolPanelId}`) !== null;
}
