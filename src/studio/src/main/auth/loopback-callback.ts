import { createServer } from 'node:http';

export type AuthorizationCallback = {
  code: string;
  state: string;
};

const callbackPath = '/callback';
const timeoutMs = 5 * 60 * 1000;

export function redirectUri(port: number): string {
  return `http://127.0.0.1:${port}${callbackPath}`;
}

export function waitForAuthorizationCallback(port: number): Promise<AuthorizationCallback> {
  return new Promise((resolve, reject) => {
    const server = createServer((request, response) => {
      const url = new URL(request.url ?? '/', redirectUri(port));
      if (url.pathname !== callbackPath) {
        response.writeHead(404).end();
        return;
      }

      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const error = url.searchParams.get('error');

      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(
        error || !code
          ? '<p>Sign-in failed. You can close this window.</p>'
          : '<p>Signed in to Lorewyrm Studio. You can close this window.</p>',
      );

      finish();
      if (error || !code || !state) {
        reject(new Error(error ?? 'The authorization response carries no code.'));
      } else {
        resolve({ code, state });
      }
    });

    const timer = setTimeout(() => {
      finish();
      reject(new Error('Sign-in timed out.'));
    }, timeoutMs);

    function finish() {
      clearTimeout(timer);
      server.close();
    }

    server.once('error', (error) => {
      finish();
      reject(error);
    });
    server.listen(port, '127.0.0.1');
  });
}
