export const maxImageEdge = 1600;
export const imageQuality = 0.82;
export const acceptedImageTypes = ['image/png', 'image/jpeg', 'image/webp'];

export type PreparedImage = {
  contentType: string;
  data: string;
};

export function fitWithin(width: number, height: number, maxEdge: number = maxImageEdge) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));

  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = '';

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }

  return btoa(binary);
}

function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, imageQuality));
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!acceptedImageTypes.includes(file.type)) {
    throw new Error(`Unsupported image type ${file.type}`);
  }

  const bitmap = await createImageBitmap(file);
  const size = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();

  const webp = await encode(canvas, 'image/webp');
  const blob = webp?.type === 'image/webp' ? webp : await encode(canvas, 'image/jpeg');

  if (!blob) {
    throw new Error('The image could not be encoded.');
  }

  return { contentType: blob.type, data: await toBase64(blob) };
}
