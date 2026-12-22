import { useState } from 'react';
import { type Location, NavigationType, useLocation, useNavigationType } from 'react-router';

import { isSideToolNavigation, writeSideTool } from './side-tool-url';

function pageOf({ pathname, search }: Location): string {
  return `${pathname}?${writeSideTool(new URLSearchParams(search), null).toString()}`;
}

export function useVisitKey(): string {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [visit, setVisit] = useState({ location, key: location.key });

  if (visit.location !== location) {
    const isToolChange =
      pageOf(visit.location) === pageOf(location) &&
      visit.location.search !== location.search &&
      (navigationType === NavigationType.Pop || isSideToolNavigation(location.state));
    setVisit({ location, key: isToolChange ? visit.key : location.key });
  }

  return visit.key;
}
