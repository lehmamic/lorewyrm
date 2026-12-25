import { vi } from 'vitest';

export function loadImagesAtOnce() {
  vi.stubGlobal(
    'Image',
    class {
      complete = true;
      naturalWidth = 1;
      src = '';
      addEventListener() {}
      removeEventListener() {}
    },
  );
}
