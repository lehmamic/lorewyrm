export const sideToolStorageKey = 'dm-tool-tool-panel';
export const sideToolWidthStorageKey = 'dm-tool-tool-panel-width';

export const sideToolWidth = { min: 320, initial: 400, max: 720 };

export function readSideToolWidth(stored: string | null): number {
  const width = Number(stored || Number.NaN);

  return width >= sideToolWidth.min && width <= sideToolWidth.max ? width : sideToolWidth.initial;
}
