import type { PickFileOptions, SaveFileRequest } from '@lorewyrm/shared';

export function pickFileWithInput(options: PickFileOptions = {}): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = (options.accept ?? []).join(',');
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.click();
  });
}

export function downloadFile(request: SaveFileRequest): Promise<boolean> {
  const blob =
    typeof request.content === 'string'
      ? new Blob([request.content], { type: request.type ?? 'text/plain' })
      : request.content;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = request.name;
  anchor.click();
  URL.revokeObjectURL(url);
  return Promise.resolve(true);
}
