import { describe, expect, it } from 'vitest';

import { Answer, answerOf } from './answer-of';

const origin = 'https://lorewyrm.example';
const files = new Set(['/assets/index-a1.js', '/favicon.svg']);

const answer = (path: string, mode = 'navigate', method = 'GET') =>
  answerOf({ method, mode, url: new URL(path, origin).href }, origin, files);

describe('answerOf', () => {
  it.each([
    '/',
    '/?tab=a',
    '/campaigns',
    '/campaigns/1/story/print',
    '/characters/1',
    '/worlds/1/wiki',
    '/invitations/token',
    '/compendium/books',
    '/admin/packs',
    '/admin/books/1',
    '/settings/app',
  ])('answers a navigation to %s with the shell', (path) => {
    expect(answer(path)).toBe(Answer.Shell);
  });

  it.each([
    '/graphql',
    '/mcp',
    '/bff/login',
    '/bff/logout',
    '/bff/user',
    '/images/1',
    '/api/plugin-host',
    '/signin-oidc',
    '/signout-callback-oidc',
    '/health',
    '/alive',
    '/admin/packages',
    '/admin/content-packs',
    '/a-new-server-route',
  ])('leaves %s to the network, as navigation and as request', (path) => {
    expect(answer(path)).toBe(Answer.Network);
    expect(answer(path, 'cors')).toBe(Answer.Network);
  });

  it('takes a file of the app from the cache, with or without a search', () => {
    expect(answer('/assets/index-a1.js', 'cors')).toBe(Answer.File);
    expect(answer('/favicon.svg?v=2', 'no-cors')).toBe(Answer.File);
    expect(answer('/favicon.svg')).toBe(Answer.File);
  });

  it('looks in the cache for an asset that only an older version has', () => {
    expect(answer('/assets/index-old.js', 'cors')).toBe(Answer.File);
  });

  it('leaves writes and other origins to the network', () => {
    expect(answer('/campaigns', 'navigate', 'POST')).toBe(Answer.Network);
    expect(answer('/assets/index-a1.js', 'cors', 'HEAD')).toBe(Answer.Network);
    expect(answer('https://id.example/campaigns')).toBe(Answer.Network);
    expect(answer('https://id.example/assets/index-a1.js', 'cors')).toBe(Answer.Network);
  });
});
