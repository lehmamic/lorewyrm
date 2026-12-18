import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ protocol: {} }));

const { createImageRequestHandler, imagePathOf } = await import('./image-protocol');

const id = '0f8fad5b-d9cb-469f-a165-70867728950e';

describe('image protocol', () => {
  it('accepts only image ids', () => {
    expect(imagePathOf(`lorewyrm-image://${id}`)).toBe(id);
    expect(imagePathOf(`lorewyrm-image://${id.toUpperCase()}`)).toBe(id);
    expect(imagePathOf('lorewyrm-image://../graphql')).toBeNull();
    expect(imagePathOf(`https://${id}`)).toBeNull();
  });

  it('fetches the image from the api with the access token', async () => {
    const send = vi.fn(
      async () =>
        new Response('png', {
          status: 200,
          headers: { 'content-type': 'image/png', 'cache-control': 'private, max-age=31536000, immutable' },
        }),
    );
    const handle = createImageRequestHandler({ apiUrl: 'https://api', accessToken: async () => 'token', fetch: send });

    const response = await handle(new Request(`lorewyrm-image://${id}`));

    expect(send).toHaveBeenCalledWith(`https://api/images/${id}`, { headers: { Authorization: 'Bearer token' } });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(await response.text()).toBe('png');
    expect(response.headers.get('cache-control')).toContain('immutable');
  });

  it('forwards the campaign and keeps the cache rule of the server', async () => {
    const campaignId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
    const send = vi.fn(async () => new Response('png', { headers: { 'cache-control': 'private, no-cache' } }));
    const handle = createImageRequestHandler({ apiUrl: 'https://api', accessToken: async () => 'token', fetch: send });

    const response = await handle(new Request(`lorewyrm-image://${id}?campaignId=${campaignId}`));

    expect(send).toHaveBeenCalledWith(`https://api/images/${id}?campaignId=${campaignId}`, {
      headers: { Authorization: 'Bearer token' },
    });
    expect(response.headers.get('cache-control')).toBe('private, no-cache');
    expect(imagePathOf(`lorewyrm-image://${id}?campaignId=../graphql`)).toBeNull();
  });

  it('does not cache error responses', async () => {
    const send = vi.fn(async () => new Response(null, { status: 404 }));
    const handle = createImageRequestHandler({ apiUrl: 'https://api', accessToken: async () => 'token', fetch: send });

    const response = await handle(new Request(`lorewyrm-image://${id}`));

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('refuses without a session, other methods and unknown urls', async () => {
    const send = vi.fn<typeof fetch>();
    const signedOut = createImageRequestHandler({ apiUrl: 'https://api', accessToken: async () => null, fetch: send });
    const signedIn = createImageRequestHandler({
      apiUrl: 'https://api',
      accessToken: async () => 'token',
      fetch: send,
    });

    expect((await signedOut(new Request(`lorewyrm-image://${id}`))).status).toBe(401);
    expect((await signedIn(new Request(`lorewyrm-image://${id}`, { method: 'POST' }))).status).toBe(405);
    expect((await signedIn(new Request('lorewyrm-image://nope'))).status).toBe(404);
    expect(send).not.toHaveBeenCalled();
  });
});
