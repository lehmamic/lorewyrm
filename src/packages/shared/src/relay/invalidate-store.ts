import type { RecordSourceProxy, RecordSourceSelectorProxy } from 'relay-runtime';

export function invalidateStore(store: RecordSourceProxy) {
  // The typings of Relay lack this method on RecordSourceProxy.
  (store as RecordSourceSelectorProxy).invalidateStore();
}
