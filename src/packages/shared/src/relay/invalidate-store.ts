import type { RecordSourceSelectorProxy } from 'relay-runtime';

export function invalidateStore(store: RecordSourceSelectorProxy) {
  store.invalidateStore();
}
