import { useEffect, useState } from 'react';
import { fetchQuery, useRelayEnvironment } from 'react-relay';
import type { GraphQLTaggedNode, OperationType } from 'relay-runtime';

type Snapshot<T> = { key: string; data: T; text: string };

export function useQuietQuery<TQuery extends OperationType>(
  query: GraphQLTaggedNode,
  variables: TQuery['variables'] | null,
  trigger: string,
  retryTrigger = trigger,
): TQuery['response'] | null {
  const environment = useRelayEnvironment();
  const key = variables && JSON.stringify(variables);
  const [snapshot, setSnapshot] = useState<Snapshot<TQuery['response']> | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState({ retryTrigger, count: 0 });

  if (attempt.retryTrigger !== retryTrigger) {
    setAttempt({ retryTrigger, count: hasFailed ? attempt.count + 1 : attempt.count });
    setHasFailed(false);
  }

  useEffect(() => {
    if (key === null) {
      return;
    }

    const subscription = fetchQuery<TQuery>(environment, query, JSON.parse(key) as TQuery['variables']).subscribe({
      next: (data) => {
        const text = JSON.stringify(data);
        setHasFailed(false);
        setSnapshot((current) => (current?.key === key && current.text === text ? current : { key, data, text }));
      },
      error: () => setHasFailed(true),
    });
    return () => subscription.unsubscribe();
  }, [environment, key, query, trigger, attempt.count]);

  return snapshot?.key === key ? snapshot.data : null;
}
