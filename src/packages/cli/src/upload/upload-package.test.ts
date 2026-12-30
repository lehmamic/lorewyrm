import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { mayUpload, signInForUploads, uploadArchive, uploadPackage } from './upload-package.ts';

const sample = join(import.meta.dirname, '../../../plugin-api/fixtures/content-packs/dnd-2024-sample');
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

describe('uploadArchive', () => {
  const archive = new Uint8Array([1, 2, 3]);

  const pack = {
    packId: 'sample',
    version: '1.0.0',
    status: 'unchanged',
    added: 0,
    changed: 0,
    unchanged: 5,
    removed: 0,
  };
  const ids = (count: number) => Array.from({ length: count }, (_, index) => `id-${index + 1}`).join(', ');
  const conflictLines = (count: number) =>
    Array.from({ length: count }, (_, index) => index + 1).flatMap((number) => [
      `  - Entry ${number} (id-${number}): almanac replaces handbook`,
      `    almanac: https://example.com/${number}?version=almanac`,
      `    handbook: https://example.com/${number}?version=handbook`,
    ]);
  const packAnswer = (result: object) =>
    JSON.stringify({
      kind: 'contentPack',
      id: 'sample',
      version: '1.0.0',
      status: 'unchanged',
      warnings: [],
      details: { goldenCases: 0, contentPacks: [result] },
    });

  it('sends the archive with the token and reports the counts', async () => {
    const fetchMock = answer(200, packAnswer(pack));

    const outcome = await uploadArchive(apiUrl, 'secret', archive);

    expect(outcome).toEqual({
      ok: true,
      message: 'content pack sample 1.0.0: unchanged (0 added, 0 changed, 5 unchanged, 0 removed)',
    });
    const [url, request] = fetchMock.mock.calls[0]!;
    expect((url as URL).href).toBe('https://api.example.com/admin/packages');
    expect(request).toMatchObject({
      method: 'POST',
      body: archive,
      headers: { Authorization: 'Bearer secret', 'Content-Type': 'application/zip' },
      redirect: 'error',
    });
  });

  it('asks for a dry run and says that nothing was written', async () => {
    const fetchMock = answer(200, packAnswer(pack));

    const outcome = await uploadArchive(apiUrl, 'secret', archive, { isDryRun: true });

    expect((fetchMock.mock.calls[0]![0] as URL).href).toBe('https://api.example.com/admin/packages?dryRun=true');
    expect(outcome.message).toMatch(/\nDry run: nothing was written\.$/);
  });

  it('reports the book sections when the server counts them', async () => {
    answer(200, packAnswer({ ...pack, version: '1.1.0', status: 'updated', sectionsChanged: 3, sectionsRemoved: 2 }));

    expect((await uploadArchive(apiUrl, 'secret', archive)).message).toBe(
      'content pack sample 1.1.0: updated (0 added, 0 changed, 5 unchanged, 0 removed; book sections: 3 changed, 2 removed)',
    );
  });

  it.each([
    [0, ''],
    [1, '\n  Extends 1 entry of other packs: id-1'],
    [2, '\n  Extends 2 entries of other packs: id-1, id-2'],
    [10, `\n  Extends 10 entries of other packs: ${ids(10)}`],
    [12, `\n  Extends 12 entries of other packs: ${ids(10)} and 2 more`],
  ])('names the extended entries of other packs, %i of them', async (count, line) => {
    const extendedIds = Array.from({ length: count }, (_, index) => `id-${index + 1}`);
    answer(200, packAnswer({ ...pack, extendedIds }));

    expect((await uploadArchive(apiUrl, 'secret', archive)).message).toBe(
      `content pack sample 1.0.0: unchanged (0 added, 0 changed, 5 unchanged, 0 removed)${line}`,
    );
  });

  it.each([
    [0, []],
    [1, ['  Warning: other rules than another book in 1 entry:', ...conflictLines(1)]],
    [12, ['  Warning: other rules than another book in 12 entries:', ...conflictLines(10), '  and 2 more']],
  ])('names the entries with other rules than another book, %i of them', async (count, lines) => {
    const ruleConflicts = Array.from({ length: count }, (_, index) => ({
      entryId: `id-${index + 1}`,
      name: `Entry ${index + 1}`,
      shownSource: 'almanac',
      shownUrl: `https://example.com/${index + 1}?version=almanac`,
      replacedSource: 'handbook',
      replacedUrl: `https://example.com/${index + 1}?version=handbook`,
    }));
    answer(200, packAnswer({ ...pack, ruleConflicts }));

    expect((await uploadArchive(apiUrl, 'secret', archive)).message.split('\n')).toEqual([
      'content pack sample 1.0.0: unchanged (0 added, 0 changed, 5 unchanged, 0 removed)',
      ...lines,
    ]);
  });

  it('counts an entry once that differs from two books', async () => {
    const conflict = { entryId: 'id-1', name: 'Entry 1', shownSource: 'almanac', shownUrl: 'a', replacedUrl: 'b' };
    const ruleConflicts = ['handbook', 'atlas'].map((replacedSource) => ({ ...conflict, replacedSource }));
    answer(200, packAnswer({ ...pack, ruleConflicts }));

    const { message } = await uploadArchive(apiUrl, 'secret', archive);

    expect(message).toContain('in 1 entry:');
    expect(message).toContain('almanac replaces handbook');
    expect(message).toContain('almanac replaces atlas');
  });

  it('reports a plugin with its golden cases, packs and warnings', async () => {
    answer(
      200,
      JSON.stringify({
        kind: 'plugin',
        id: 'dnd-2024',
        version: '1.4.0',
        status: 'imported',
        warnings: ['Something to know.'],
        details: { goldenCases: 98, contentPacks: [pack] },
      }),
    );

    expect((await uploadArchive(apiUrl, 'secret', archive)).message.split('\n')).toEqual([
      'plugin dnd-2024 1.4.0: imported (98 golden cases passed)',
      '- content pack sample 1.0.0: unchanged (0 added, 0 changed, 5 unchanged, 0 removed)',
      'Warning: Something to know.',
    ]);
  });

  it('says what to do when the version has other content', async () => {
    answer(409, JSON.stringify({ detail: 'Conflict.', problems: ['dnd-2024 1.4.0'] }));

    expect(await uploadArchive(apiUrl, 'secret', archive)).toEqual({
      ok: false,
      message: 'The upload failed (409). Conflict.\n- dnd-2024 1.4.0\nRaise the version and upload again.',
    });
  });

  it('does not say that the import goes on after a dry run', async () => {
    answer(524, '');

    expect((await uploadArchive(apiUrl, 'secret', archive, { isDryRun: true })).message).toContain(
      'A dry run writes nothing',
    );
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

describe('uploadArchive with an overview', () => {
  const archive = new Uint8Array([1]);
  const overview = (packId: string, changes: object = {}) => ({
    packId,
    version: '1.0.0',
    entries: 2,
    fields: [{ field: 'data.price', overridden: ['x:item:lamp'], omitted: [], fromPlugin: ['x:item:oil'] }],
    lostTags: [],
    omitsWithoutEffect: [],
    ...changes,
  });
  const counts = { status: 'updated', added: 0, changed: 1, unchanged: 0, removed: 0 };
  const answerOfPack = (item: object) =>
    answer(
      200,
      JSON.stringify({
        kind: 'contentPack',
        id: 'guide',
        version: '1.0.0',
        status: 'updated',
        warnings: [],
        details: { goldenCases: 0, contentPacks: [{ packId: 'guide', version: '1.0.0', ...counts, overview: item }] },
      }),
    );
  const table = [
    'guide 1.0.0: 2 entries of a book also in the free rules of the plugin',
    '  field       overridden  omitted  from the plugin',
    '  data.price           1        0                1',
  ];

  it('shows the overview of a pack, with ids only when asked', async () => {
    answerOfPack(overview('guide'));
    expect((await uploadArchive(apiUrl, 'secret', archive)).message.split('\n').slice(1)).toEqual(table);

    answerOfPack(overview('guide'));
    expect((await uploadArchive(apiUrl, 'secret', archive, { withIds: true })).message.split('\n').slice(1)).toEqual([
      ...table,
      '    overridden: x:item:lamp',
      '    from the plugin: x:item:oil',
    ]);
  });

  it('shows only the title for a pack that shares nothing with the free rules', async () => {
    answerOfPack(overview('guide', { entries: 0, fields: [] }));

    expect((await uploadArchive(apiUrl, 'secret', archive)).message.split('\n').slice(1)).toEqual([
      'guide 1.0.0: 0 entries of a book also in the free rules of the plugin',
    ]);
  });

  const withWarnings = overview('guide', {
    lostTags: [{ entryId: 'x:item:lamp', tag: 'glow' }],
    omitsWithoutEffect: [{ entryId: 'x:item:oil', field: 'data.co\u001b[31m\nlour' }],
  });

  it('warns about lost tags and omits without an effect, without control characters', async () => {
    answerOfPack(withWarnings);

    const { ok, message } = await uploadArchive(apiUrl, 'secret', archive);

    expect(ok).toBe(true);
    expect(message.split('\n').slice(-2)).toEqual([
      expect.stringContaining('Warning: guide: x:item:oil: data.co [31m lour in omits has no effect.'),
      expect.stringContaining('Warning: guide: x:item:lamp has no tag glow, which it has in the plugin'),
    ]);
  });

  it('fails after warnings with --strict, and says that a real upload was written', async () => {
    answerOfPack(withWarnings);
    const uploaded = await uploadArchive(apiUrl, 'secret', archive, { isStrict: true });
    expect(uploaded.ok).toBe(false);
    expect(uploaded.message).toMatch(
      /\n2 warnings are errors because of --strict\.\nThe package was uploaded all the same\.$/,
    );

    answerOfPack(withWarnings);
    const checked = await uploadArchive(apiUrl, 'secret', archive, { isStrict: true, isDryRun: true });
    expect(checked.ok).toBe(false);
    expect(checked.message).toMatch(/because of --strict\.\nDry run: nothing was written\.$/);

    answerOfPack(overview('guide'));
    expect((await uploadArchive(apiUrl, 'secret', archive, { isStrict: true })).ok).toBe(true);
  });

  it('shows every installed pack after the dry run of a plugin', async () => {
    const migration = {
      characters: { ok: 0, failed: 0, waitingForBook: 0 },
      statblocks: { ok: 0, failed: 0 },
      failures: [],
    };
    answer(
      200,
      JSON.stringify({
        kind: 'plugin',
        id: 'x',
        version: '2.0.0',
        status: 'updated',
        warnings: [],
        details: {
          goldenCases: 1,
          contentPacks: [],
          migration,
          installedPacks: [overview('atlas', { entries: 1 }), withWarnings],
        },
      }),
    );

    const { ok, message } = await uploadArchive(apiUrl, 'secret', archive, { isDryRun: true });

    expect(ok).toBe(true);
    expect(message).toContain('\natlas 1.0.0: 1 entry of a book also in the free rules of the plugin\n');
    expect(message).toContain(`\n${table.join('\n')}\n`);
    expect(message).toContain('\nWarning: guide: x:item:lamp has no tag glow');
  });
});

describe('uploadArchive with a trial migration', () => {
  const archive = new Uint8Array([1, 2, 3]);
  const nobody = {
    characters: { ok: 0, failed: 0, waitingForBook: 0 },
    statblocks: { ok: 0, failed: 0 },
    failures: [],
  };
  const pluginAnswer = (status: string, migration?: object) =>
    answer(
      200,
      JSON.stringify({
        kind: 'plugin',
        id: 'migrating',
        version: '1.1.0',
        status,
        warnings: [],
        details: { goldenCases: 2, contentPacks: [], migration },
      }),
    );
  const dryRun = () => uploadArchive(apiUrl, 'secret', archive, { isDryRun: true });
  const failure = (number: number, kind = 'character', message = 'Refused.') => ({
    kind,
    id: `id-${number}`,
    stateVersion: '1.0.0',
    message,
  });

  it('succeeds when everything can be migrated', async () => {
    pluginAnswer('imported', {
      ...nobody,
      characters: { ok: 3, failed: 0, waitingForBook: 0 },
      statblocks: { ok: 2, failed: 0 },
    });

    expect(await dryRun()).toEqual({
      ok: true,
      message: [
        'plugin migrating 1.1.0: imported (2 golden cases passed)',
        'Trial migration of what the server stores:',
        '  Characters: 3 ok, 0 failed, 0 waiting for a book',
        '  Stat blocks: 2 ok, 0 failed',
        'Dry run: nothing was written.',
      ].join('\n'),
    });
  });

  it('fails and lists every failure', async () => {
    const characters = Array.from({ length: 11 }, (_, index) => failure(index + 1));
    pluginAnswer('imported', {
      characters: { ok: 1, failed: 11, waitingForBook: 0 },
      statblocks: { ok: 0, failed: 1 },
      failures: [...characters, failure(12, 'statblock', 'No health.')],
    });

    const outcome = await dryRun();

    expect(outcome.ok).toBe(false);
    expect(outcome.message.split('\n')).toEqual([
      'plugin migrating 1.1.0: imported (2 golden cases passed)',
      'Trial migration of what the server stores:',
      '  Characters: 1 ok, 11 failed, 0 waiting for a book',
      '  Stat blocks: 0 ok, 1 failed',
      ...characters.map(({ id }) => `  - Failed character ${id} (state version 1.0.0): Refused.`),
      '  - Failed stat block id-12 (state version 1.0.0): No health.',
      'Dry run: nothing was written.',
    ]);
  });

  it.each([
    ['characters', { characters: { ok: 0, failed: 1, waitingForBook: 0 } }],
    ['stat blocks', { statblocks: { ok: 0, failed: 1 } }],
  ])('fails for failed %s alone', async (_, counts) => {
    pluginAnswer('imported', { ...nobody, ...counts });

    expect((await dryRun()).ok).toBe(false);
  });

  it('succeeds when characters only wait for a book', async () => {
    pluginAnswer('imported', { ...nobody, characters: { ok: 0, failed: 0, waitingForBook: 4 } });

    const outcome = await dryRun();

    expect(outcome.ok).toBe(true);
    expect(outcome.message).toContain('4 waiting for a book');
  });

  it('counts the failures of a version that is already installed', async () => {
    pluginAnswer('unchanged', { ...nobody, statblocks: { ok: 0, failed: 1 }, failures: [failure(1, 'statblock')] });

    expect((await dryRun()).ok).toBe(false);
  });

  it('prints a message of a plugin on one line without control characters', async () => {
    const message = 'first\r\n::error::second\u001b[31m third\u2028fourth\u202e';
    pluginAnswer('imported', {
      ...nobody,
      characters: { ok: 0, failed: 1, waitingForBook: 0 },
      failures: [failure(1, 'character', message)],
    });

    expect((await dryRun()).message).toContain(
      '  - Failed character id-1 (state version 1.0.0): first ::error::second [31m third fourth \n',
    );
  });

  it.each(['imported', 'updated'])('fails when the server answers %s without a trial', async (status) => {
    pluginAnswer(status);

    const outcome = await dryRun();

    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain('The server is too old for a trial migration');
  });

  it('accepts no trial for a version that a higher one has replaced', async () => {
    pluginAnswer('unchanged');

    expect((await dryRun()).ok).toBe(true);
  });

  it('expects no trial from a real upload', async () => {
    pluginAnswer('imported');

    expect((await uploadArchive(apiUrl, 'secret', archive)).ok).toBe(true);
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

describe('uploadPackage and signInForUploads', () => {
  const environment = {
    LOREWYRM_PUBLISHER_SECRET: 'top-secret',
    LOREWYRM_API_URL: apiUrl,
    LOREWYRM_ISSUER: 'https://auth.example.com/realms/test',
  };

  function server(roles: string[], expiresIn?: number) {
    const requests: string[] = [];
    vi.stubGlobal('fetch', (input: string | URL) => {
      const url = input.toString();
      requests.push(url);
      return Promise.resolve(
        url.endsWith('openid-configuration')
          ? Response.json({ token_endpoint: 'https://auth.example.com/token' })
          : url === 'https://auth.example.com/token'
            ? Response.json({ access_token: token({ realm_access: { roles } }), expires_in: expiresIn })
            : Response.json({ kind: 'contentPack', id: 'sample', version: '1.0.0', status: 'imported' }),
      );
    });
    return requests;
  }

  it('checks, signs in and sends', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const requests = server(['package-publisher']);

    await uploadPackage(sample, { target: 'production', isDryRun: false }, environment);

    expect(requests.at(-1)).toBe('https://api.example.com/admin/packages');
    expect(log.mock.calls.flat().join('\n')).not.toContain('top-secret');
    log.mockRestore();
  });

  it('sends nothing without the realm role', async () => {
    const requests = server(['offline_access']);

    await expect(uploadPackage(sample, { target: 'production', isDryRun: false }, environment)).rejects.toThrow(
      'no realm role "administrator" or "package-publisher"',
    );
    expect(requests).toHaveLength(2);
  });

  it('signs in once for several uploads', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const requests = server(['package-publisher'], 300);

    const upload = await signInForUploads('local', environment);
    await upload(sample);
    await upload(sample);

    expect(requests.filter((url) => url.endsWith('/token'))).toHaveLength(1);
    expect(requests.filter((url) => url.endsWith('/admin/packages'))).toHaveLength(2);
    log.mockRestore();
  });

  it('refuses an account without the realm role before the first upload', async () => {
    server(['offline_access']);

    await expect(signInForUploads('local', environment)).rejects.toThrow('no realm role');
  });

  it('does not sign in for an invalid package', async () => {
    const requests = server(['administrator']);

    await expect(
      uploadPackage(import.meta.dirname, { target: 'production', isDryRun: false }, environment),
    ).rejects.toThrow('is no package');
    expect(requests).toEqual([]);
  });
});
