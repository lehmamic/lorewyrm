import { useEffect, useEffectEvent } from 'react';
import { useRelayEnvironment } from 'react-relay';
import {
  createOperationDescriptor,
  getFragment,
  getPaginationMetadata,
  getPaginationVariables,
  getSelector,
  type GraphQLTaggedNode,
} from 'relay-runtime';

import { AppRelayEnvironment, type LoadedOperation, type LoadOnRefresh } from './app-relay-environment';

type RefreshLoadedPagesOptions = {
  fragment: GraphQLTaggedNode;
  query: object;
  loaded: number;
  pageSize: number;
  maximumRequest: number;
};

type Connection = { pageInfo?: { endCursor?: string | null; hasNextPage?: boolean } };

function connectionAt(data: unknown, path: ReadonlyArray<string | number>): Connection | undefined {
  return path.reduce<unknown>((value, key) => (value as Record<string | number, unknown> | undefined)?.[key], data) as
    Connection | undefined;
}

export function useRefreshLoadedPages({
  fragment,
  query,
  loaded,
  pageSize,
  maximumRequest,
}: RefreshLoadedPagesOptions) {
  const environment = useRelayEnvironment();
  const node = getFragment(fragment);
  const selector = getSelector(node, query);
  const owner = selector?.kind === 'SingularReaderSelector' ? selector.owner.identifier : null;

  const load = useEffectEvent<LoadOnRefresh>(async (fetchOperation) => {
    if (selector?.kind !== 'SingularReaderSelector') {
      return [];
    }

    const { connectionPathInFragmentData, paginationRequest, paginationMetadata } = getPaginationMetadata(
      node,
      'useRefreshLoadedPages',
    );
    const baseVariables = { ...selector.owner.variables, ...selector.variables };
    const chunks: LoadedOperation[] = [];
    let missing = Math.max(loaded, pageSize);
    let cursor: string | null = null;

    while (missing > 0) {
      const count = Math.min(missing, maximumRequest);
      const variables = getPaginationVariables('forward', count, cursor, baseVariables, {}, paginationMetadata);
      const chunk = await fetchOperation(createOperationDescriptor(paginationRequest, variables));
      const pageInfo = connectionAt(chunk.response.data, connectionPathInFragmentData)?.pageInfo;
      chunks.push(chunk);
      missing -= count;
      cursor = pageInfo?.endCursor ?? null;

      if (!pageInfo?.hasNextPage || cursor === null) {
        break;
      }
    }

    return chunks;
  });

  const loadedCount = useEffectEvent(() => loaded);

  useEffect(() => {
    if (!(environment instanceof AppRelayEnvironment) || owner === null) {
      return;
    }
    return environment.replaceOnRefresh(owner, {
      load: (fetchOperation) => load(fetchOperation),
      loadedCount: () => loadedCount(),
    });
  }, [environment, owner]);
}
