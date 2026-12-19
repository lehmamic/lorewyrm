import { execFile } from 'node:child_process';

import { findOnPath } from './find-on-path';
import { toPlatformCommand } from './platform-command';
import type { SearchPath } from './search-path';

export type RunResult = { code: number | null; out: string; error: string };

export type Programs = {
  platform: NodeJS.Platform;
  which: (name: string) => string | undefined;
  environment: () => NodeJS.ProcessEnv;
  run: (file: string, args: string[], environment?: NodeJS.ProcessEnv) => Promise<RunResult>;
};

const checkTimeoutMs = 15_000;
const ownVariables = /^(?:ELECTRON_|DM_STUDIO_|DMTOOL_|CLAUDECODE$|CLAUDE_CODE_(?:ENTRYPOINT|SESSION_ID|SSE_PORT)$)/;

export function environmentForAgents(environment: NodeJS.ProcessEnv, searchPath: string): NodeJS.ProcessEnv {
  const kept = Object.entries(environment).filter(
    ([name]) => !ownVariables.test(name) && name.toUpperCase() !== 'PATH',
  );
  const proxied = [environment.NO_PROXY ?? environment.no_proxy, '127.0.0.1', 'localhost'].filter(Boolean).join(',');
  return { ...Object.fromEntries(kept), PATH: searchPath, NO_PROXY: proxied, no_proxy: proxied };
}

export function createPrograms(searchPath: SearchPath, platform: NodeJS.Platform = process.platform): Programs {
  const environment = () => environmentForAgents(process.env, searchPath.value());
  return {
    platform,
    environment,
    which: (name) => findOnPath(name, searchPath.value(), platform),
    run: (file, args, additions = {}) =>
      new Promise((resolve) => {
        const command = toPlatformCommand(platform, { file, args });
        const child = execFile(
          command.file,
          command.args,
          {
            timeout: checkTimeoutMs,
            env: { ...environment(), ...additions },
            encoding: 'utf8',
            windowsHide: true,
            windowsVerbatimArguments: command.isVerbatim,
          },
          (error, out, errorOutput) => {
            const code = error ? error.code : 0;
            resolve({ code: typeof code === 'number' ? code : null, out, error: errorOutput });
          },
        );
        child.stdin?.on('error', () => undefined);
        child.stdin?.end();
      }),
  };
}
