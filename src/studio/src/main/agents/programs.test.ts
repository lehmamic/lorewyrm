import { describe, expect, it } from 'vitest';

import { findOnPath } from './find-on-path';
import { toPlatformCommand } from './platform-command';
import { environmentForAgents } from './programs';
import { SearchPath } from './search-path';

describe('SearchPath', () => {
  it('adds the folders of the login shell and the usual ones behind the current path', async () => {
    const path = new SearchPath({
      platform: 'darwin',
      environment: { PATH: '/usr/bin' },
      home: '/Users/mira',
      loginShell: () => Promise.resolve('/usr/bin:/Users/mira/.nvm/bin'),
    });
    await path.load();

    expect(path.value()).toBe(
      '/usr/bin:/Users/mira/.nvm/bin:/Users/mira/.local/bin:/Users/mira/.claude/local:/opt/homebrew/bin:/usr/local/bin',
    );
  });

  it('keeps a fixed path, even an empty one', async () => {
    const path = new SearchPath({ platform: 'darwin', environment: { PATH: '/usr/bin' }, home: '/h', fixed: '' });
    await path.load();

    expect(path.value()).toBe('');
  });

  it('knows the install folders on Windows', async () => {
    const path = new SearchPath({
      platform: 'win32',
      environment: { Path: 'C:\\Windows', LOCALAPPDATA: 'C:\\Local' },
      home: 'C:\\Users\\mira',
    });
    await path.load();

    expect(path.value()).toBe(
      'C:\\Windows;C:\\Users\\mira\\.local\\bin;C:\\Local\\Programs\\OpenAI\\Codex\\bin;C:\\Local\\agy\\bin',
    );
  });
});

describe('findOnPath', () => {
  it('prefers a real program to a command file on Windows and skips relative folders', () => {
    const files = ['C:\\tools\\claude.cmd', 'C:\\tools\\claude.exe', 'bin\\claude.exe'];

    expect(findOnPath('claude', 'bin;C:\\tools', 'win32', (file) => files.includes(file))).toBe(
      'C:\\tools\\claude.exe',
    );
  });
});

describe('toPlatformCommand', () => {
  it('starts a command file through cmd.exe', () => {
    expect(toPlatformCommand('win32', { file: 'C:\\My Tools\\codex.cmd', args: ['-c', "a='b & c'"] })).toEqual({
      file: 'cmd.exe',
      args: ['/d', '/s', '/c', `""C:\\My Tools\\codex.cmd" "-c" "a='b & c'""`],
      isVerbatim: true,
    });
  });

  it.each(['"', '%PATH%', '!x!', 'a\nb'])('refuses %s for a command file', (argument) => {
    expect(() => toPlatformCommand('win32', { file: 'C:\\codex.cmd', args: [argument] })).toThrow('safely');
    expect(toPlatformCommand('win32', { file: 'C:\\codex.exe', args: [argument] }).args).toEqual([argument]);
  });
});

describe('environmentForAgents', () => {
  it('leaves out the variables of the app and keeps the proxy away from this computer', () => {
    const environment = environmentForAgents(
      {
        ELECTRON_RUN_AS_NODE: '1',
        CLAUDECODE: '1',
        DMTOOL_API_URL: 'x',
        LANG: 'de_CH',
        NO_PROXY: 'a.example',
        Path: 'old',
      },
      '/bin',
    );

    expect(environment).toEqual({
      LANG: 'de_CH',
      PATH: '/bin',
      NO_PROXY: 'a.example,127.0.0.1,localhost',
      no_proxy: 'a.example,127.0.0.1,localhost',
    });
  });
});
