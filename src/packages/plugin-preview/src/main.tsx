import '@lorewyrm/design-system/tokens.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { createWorkerPluginHost } from '@lorewyrm/plugin-host-worker';

import { PreviewApp } from './preview-app';
import { publishReport } from './use-preview-report';

publishReport({ kind: 'loading' });

const createPluginHost = () => createWorkerPluginHost();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreviewApp createPluginHost={createPluginHost} />
  </StrictMode>,
);
