export const maxCropZoom = 4;

export type SquareCrop = { x: number; y: number; zoom: number };

export const initialCrop: SquareCrop = { x: 0.5, y: 0.5, zoom: 1 };

export type CropSize = { width: number; height: number };

export type CropArea = { left: number; top: number; side: number };

export function clampShare(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function cropAreaOf({ width, height }: CropSize, { x, y, zoom }: SquareCrop): CropArea {
  const side = Math.min(width, height) / Math.min(maxCropZoom, Math.max(1, zoom));

  return { left: (width - side) * clampShare(x), top: (height - side) * clampShare(y), side };
}
