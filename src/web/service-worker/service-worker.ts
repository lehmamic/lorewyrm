import { startAppWorker } from './app-worker';

startAppWorker(self as unknown as ServiceWorkerGlobalScope, __APP__);
