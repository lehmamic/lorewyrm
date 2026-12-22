import { useEffect, useRef, useState } from 'react';
import type { LoadMoreFn } from 'react-relay';
import type { OperationType } from 'relay-runtime';

type LoadedPagesOptions = {
  listKey: string;
  page: number;
  onPageChange: (page: number) => void;
  loaded: number;
  hasNext: boolean;
  isLoadingNext: boolean;
  loadNext: LoadMoreFn<OperationType>;
  pageSize: number;
  maximumRequest: number;
};

export function useLoadedPages({
  listKey,
  page,
  onPageChange,
  loaded,
  hasNext,
  isLoadingNext,
  loadNext,
  pageSize,
  maximumRequest,
}: LoadedPagesOptions) {
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const withoutProgress = useRef<string | null>(null);
  const hasFailed = failedKey === listKey;
  const position = `${loaded}:${listKey}`;
  const missing = page * pageSize - loaded;

  useEffect(() => {
    if (withoutProgress.current !== position) {
      withoutProgress.current = null;
    }
    if (missing <= 0 || !hasNext || isLoadingNext || hasFailed || withoutProgress.current !== null) {
      return;
    }

    let isStarting = true;
    loadNext(Math.min(missing, maximumRequest), {
      onComplete: (error) => {
        if (error) {
          setFailedKey(listKey);
        } else if (!isStarting) {
          withoutProgress.current = position;
        }
      },
    });
    isStarting = false;
  }, [hasFailed, hasNext, isLoadingNext, listKey, loadNext, maximumRequest, missing, position]);

  return () => {
    setFailedKey(null);
    loadNext(pageSize, { onComplete: (error) => error && setFailedKey(listKey) });
    onPageChange(Math.ceil(loaded / pageSize) + 1);
  };
}
