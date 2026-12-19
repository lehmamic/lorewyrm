import type { RecordProxy, RecordSourceProxy } from 'relay-runtime';

export function addLogToSession(store: RecordSourceProxy, sessionId: string, log: RecordProxy | null | undefined) {
  const session = store.get(sessionId);
  const logs = session?.getLinkedRecords('logs');

  if (log && session && logs && !logs.some((other) => other?.getDataID() === log.getDataID())) {
    session.setLinkedRecords([...logs, log], 'logs');
  }
}

export function removeLogFromSession(store: RecordSourceProxy, sessionId: string, logId: string) {
  const session = store.get(sessionId);
  const logs = session?.getLinkedRecords('logs');

  if (session && logs) {
    session.setLinkedRecords(
      logs.filter((log) => log?.getDataID() !== logId),
      'logs',
    );
  }
}
