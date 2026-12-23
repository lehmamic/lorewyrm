import primitives from '../../host/primitives.js?raw';
import shimV1 from '../../host/shim-v1.js?raw';
import type { HostScripts } from './script-host.ts';

export const hostScripts: HostScripts = { primitives, shims: [shimV1] };
