import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';

import { UrlHistory, useChangeSearchParams } from './use-url-state';

export function useUrlAction(name: string) {
  const { search } = useLocation();
  const changeSearchParams = useChangeSearchParams();
  const isRequested = new URLSearchParams(search).has(name);
  const [wasRequested, setWasRequested] = useState(isRequested);
  const [isOpen, setIsOpen] = useState(isRequested);

  if (isRequested !== wasRequested) {
    setWasRequested(isRequested);
    if (isRequested) {
      setIsOpen(true);
    }
  }

  useEffect(() => {
    if (isRequested) {
      changeSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.delete(name);
        return next;
      }, UrlHistory.Replace);
    }
  }, [changeSearchParams, isRequested, name]);

  return [isOpen, setIsOpen] as const;
}
