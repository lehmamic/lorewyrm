import { startTurnedOffWorker } from './turned-off-worker';

startTurnedOffWorker(self as unknown as ServiceWorkerGlobalScope);
