import { describe, expect, it, vi } from 'vitest';

import { copyLink, maxSavedFileBytes, saveFile, showNotification } from './platform-ipc';

function dependencies(filePath: string | undefined) {
  return {
    dialog: {
      showSaveDialog: vi.fn(() => Promise.resolve({ canceled: filePath === undefined, filePath: filePath ?? '' })),
    },
    writeFile: vi.fn(() => Promise.resolve()),
  };
}

describe('saveFile', () => {
  it('writes the content where the user chose and suggests only the file name', async () => {
    const deps = dependencies('/Users/mira/export.json');

    await expect(saveFile(null, { name: '../../etc/export.json', content: '{}' }, deps)).resolves.toBe(true);

    expect(deps.dialog.showSaveDialog).toHaveBeenCalledWith({ defaultPath: 'export.json' });
    expect(deps.writeFile).toHaveBeenCalledWith('/Users/mira/export.json', '{}');
  });

  it('writes nothing when the user cancels', async () => {
    const deps = dependencies(undefined);

    await expect(saveFile(null, { name: 'export.json', content: new Uint8Array([1]) }, deps)).resolves.toBe(false);

    expect(deps.writeFile).not.toHaveBeenCalled();
  });

  it('rejects an invalid or too large request', async () => {
    const deps = dependencies('/tmp/x');

    await expect(saveFile(null, { name: 7, content: '' }, deps)).rejects.toThrow('Invalid save request.');
    await expect(
      saveFile(null, { name: 'big.bin', content: new Uint8Array(maxSavedFileBytes + 1) }, deps),
    ).rejects.toThrow('too large');
  });
});

describe('showNotification', () => {
  it('shows a valid notification and ignores others', () => {
    const show = vi.fn();
    const factory = { isSupported: () => true, show };

    showNotification({ title: 'Session tonight', body: '19:30' }, factory);
    showNotification({ title: '' }, factory);
    showNotification(null, factory);

    expect(show).toHaveBeenCalledExactlyOnceWith({ title: 'Session tonight', body: '19:30' });
  });
});

describe('copyLink', () => {
  it('copies an invitation link with the address of the web app', () => {
    const writeText = vi.fn();

    void copyLink('/invitations/abc_-1', 'https://lorewyrm.example', writeText);

    expect(writeText).toHaveBeenCalledExactlyOnceWith('https://lorewyrm.example/invitations/abc_-1');
  });

  it('copies the link of a view with its search', () => {
    const writeText = vi.fn();

    void copyLink('/compendium/entries/dnd%3Atoad?q=a+b&f.level=1#top', 'https://lorewyrm.example', writeText);

    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      'https://lorewyrm.example/compendium/entries/dnd%3Atoad?q=a+b&f.level=1#top',
    );
  });

  it.each([
    'https://evil.example',
    '//evil.example/invitations/abc',
    '/\\evil.example',
    '/\t/evil.example',
    '//',
    'settings',
    '',
    'javascript:alert(1)',
    `/${'x'.repeat(4096)}`,
    7,
    null,
  ])('rejects %s', (path) => {
    const writeText = vi.fn();

    expect(() => copyLink(path, 'https://lorewyrm.example', writeText)).toThrow('Invalid link.');
    expect(writeText).not.toHaveBeenCalled();
  });
});
