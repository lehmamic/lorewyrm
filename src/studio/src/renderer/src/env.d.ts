import type { StudioApi } from '../../preload/studio-api';

declare global {
  interface Window {
    studio: StudioApi;
  }
}
