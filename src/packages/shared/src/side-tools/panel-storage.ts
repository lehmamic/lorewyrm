import type { SideToolWidth } from './side-tool';

export const sideToolStorageKey = 'dm-tool-tool-panel';
export const sideToolWidth: SideToolWidth = {
  storageKey: 'dm-tool-tool-panel-width',
  min: 320,
  initial: 480,
  max: 720,
};

export function readSideToolWidth(stored: string | null, { min, initial, max }: SideToolWidth): number {
  const width = Number(stored || Number.NaN);

  return width >= min && width <= max ? width : initial;
}
