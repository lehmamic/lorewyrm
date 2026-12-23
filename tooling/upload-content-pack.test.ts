import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { unzipSync } from 'fflate';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mayUpload, packArchive, uploadArchive, uploadTarget } from './upload-content-pack.ts';

const sample = join(import.meta.dirname, '../src/packages/plugin-api/fixtures', 'content-packs', 'dnd-2024-sample');
const apiUrl = 'https://api.example.com';

function answer(status: number, body: string) {
  const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(new Response(body, { status })));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function token(payload: unknown): string {
  return ['header', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'signature'].join('.');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('packArchive', () => {
  it('contains pack.json and the images', () => {
    const files = unzipSync(packArchive(sample));

    expect(Object.keys(files).sort()).toEqual(['images/cave-toad.png', 'pack.json']);
    expect(Buffer.from(files['pack.json']!)).toEqual(readFileSync(join(sample, 'pack.json')));
    expect(Buffer.from(files['images/cave-toad.png']!)).toEqual(readFileSync(join(sample, 'images', 'cave-toad.png')));
  });
});

describe('uploadArchive', () => {
  const archive = new Uint8Array([1, 2, 3]);

  it('sends the archive with the token and reports the counts', async () => {
    const fetchMock = answer(
      200,
      JSON.stringify({
        packId: 'sample',
        version: '1.0.0',
        status: 'unchanged',
        added: 0,
        changed: 0,
        unchanged: 5,
        removed: 0,
      }),
    );

    const outcome = await uploadArchive(apiUrl, 'secret', archive);

    expect(outcome).toEqual({
      ok: true,
      message: 'sample 1.0.0: unchanged (0 added, 0 changed, 5 unchanged, 0 removed)',
    });
    const [url, request] = fetchMock.mock.calls[0]!;
    expect((url as URL).href).toBe('https://api.example.com/admin/content-packs');
    expect(request).toMatchObject({
      method: 'POST',
      body: archive,
      headers: { Authorization: 'Bearer secret', 'Content-Type': 'application/zip' },
    });
  });

  it('reports the book sections when the server counts them', async () => {
    answer(
      200,
      JSON.stringify({
        packId: 'sample',
        version: '1.1.0',
        status: 'updated',
        added: 0,
        changed: 1,
        unchanged: 4,
        removed: 0,
        sectionsChanged: 3,
        sectionsRemoved: 2,
      }),
    );

    expect(await uploadArchive(apiUrl, 'secret', archive)).toEqual({
      ok: true,
      message:
        'sample 1.1.0: updated (0 added, 1 changed, 4 unchanged, 0 removed; book sections: 3 changed, 2 removed)',
    });
  });

  it('lists the problems of a rejected pack', async () => {
    answer(422, JSON.stringify({ detail: 'Rejected.', problems: ['first', 'second'] }));

    expect(await uploadArchive(apiUrl, 'secret', archive)).toEqual({
      ok: false,
      message: 'The upload failed (422). Rejected.\n- first\n- second',
    });
  });

  it.each([
    [403, 'realm role "administrator" or "package-publisher"'],
    [524, 'the import goes on'],
    [500, 'The upload failed (500)'],
  ])('explains the status %i', async (status, text) => {
    answer(status, '<html></html>');

    const outcome = await uploadArchive(apiUrl, 'secret', archive);

    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain(text);
  });

  it('does not take the page of the web app for a result', async () => {
    answer(200, '<html></html>');

    expect((await uploadArchive(apiUrl, 'secret', archive)).ok).toBe(false);
  });

  it('reports a broken connection', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed', { cause: new Error('ECONNRESET') })));

    const outcome = await uploadArchive(apiUrl, 'secret', archive);

    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain('ECONNRESET');
  });
});

describe('mayUpload', () => {
  it.each([
    [token({ realm_access: { roles: ['offline_access', 'administrator'] } }), true],
    [token({ realm_access: { roles: ['package-publisher'] } }), true],
    [token({ realm_access: { roles: ['offline_access'] } }), false],
    [token({}), false],
    ['no token', false],
  ])('reads the realm roles of %s', (accessToken, expected) => {
    expect(mayUpload(accessToken)).toBe(expected);
  });
});

describe('uploadTarget', () => {
  it('knows local and production and takes overrides', () => {
    expect(uploadTarget('local', {}).apiUrl).toBe('http://localhost:5280');
    expect(uploadTarget('production', {}).issuer).toBe('https://auth.lehmamic.ch/realms/lorewyrm');
    expect(uploadTarget('local', { DMTOOL_API_URL: 'http://127.0.0.1:9000' }).apiUrl).toBe('http://127.0.0.1:9000');
  });

  it.each([{ DMTOOL_API_URL: 'http://example.com' }, { DMTOOL_ISSUER: 'http://example.com/realms/test' }])(
    'refuses plain http outside localhost: %o',
    (environment) => {
      expect(() => uploadTarget('production', environment)).toThrow('must use https');
    },
  );

  it('refuses an unknown target', () => {
    expect(() => uploadTarget('staging', {})).toThrow('Unknown target');
  });
});
