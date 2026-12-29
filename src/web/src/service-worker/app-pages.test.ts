import type { RouteObject } from 'react-router';
import { describe, expect, it } from 'vitest';

import { createAppRoutes } from '@lorewyrm/shared';

import { appPages } from '../../service-worker/answer-of';

function pathsOf(routes: RouteObject[], parent = ''): string[] {
  return routes.flatMap(({ path, children }) => {
    const full = [parent, path ?? ''].join('/').replace(/\/+/g, '/');
    return [full, ...pathsOf(children ?? [], full)];
  });
}

describe('the pages that the service worker answers', () => {
  it('are those of the routes of the app', () => {
    const firstSegments = pathsOf(createAppRoutes())
      .map((path) => path.split('/')[1] ?? '')
      .filter((segment) => segment !== '*');

    expect([...new Set(firstSegments)].sort()).toEqual([...appPages].sort());
  });
});
