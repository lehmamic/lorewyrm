import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App, type AppProps } from './app';

export function startApp(props: AppProps): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App {...props} />
    </StrictMode>,
  );
}
