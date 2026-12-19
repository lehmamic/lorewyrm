export type Command = { file: string; args: string[] };
export type PlatformCommand = Command & { isVerbatim: boolean };

const shim = /\.(?:cmd|bat)$/i;
const unsafeInShim = /["%!\r\n]/;

export const isShim = (platform: NodeJS.Platform, file: string): boolean => platform === 'win32' && shim.test(file);

// cmd.exe interprets a shim's arguments, so nothing that can leave the quotes may get there
export function toPlatformCommand(platform: NodeJS.Platform, { file, args }: Command): PlatformCommand {
  if (!isShim(platform, file)) {
    return { file, args, isVerbatim: false };
  }
  if ([file, ...args].some((part) => unsafeInShim.test(part))) {
    throw new Error('This argument cannot be passed to a command file safely.');
  }
  const line = [file, ...args].map((part) => `"${part}"`).join(' ');
  return { file: 'cmd.exe', args: ['/d', '/s', '/c', `"${line}"`], isVerbatim: true };
}
