import { protocol } from 'electron';

export const imageScheme = 'lorewyrm-image';

const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ImageRequestHandlerOptions = {
  apiUrl: string;
  accessToken: () => Promise<string | null>;
  fetch?: typeof fetch;
};

export function imageIdOf(url: string): string | null {
  try {
    const parsed = new URL(url);
    const id = parsed.hostname || parsed.pathname.replace(/^\/+/, '');

    return parsed.protocol === `${imageScheme}:` && guidPattern.test(id) ? id.toLowerCase() : null;
  } catch {
    return null;
  }
}

export function createImageRequestHandler({ apiUrl, accessToken, fetch: send = fetch }: ImageRequestHandlerOptions) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'GET') {
      return new Response(null, { status: 405 });
    }

    const id = imageIdOf(request.url);
    if (!id) {
      return new Response(null, { status: 404 });
    }

    const token = await accessToken();
    if (!token) {
      return new Response(null, { status: 401 });
    }

    const response = await send(`${apiUrl}/images/${id}`, { headers: { Authorization: `Bearer ${token}` } });

    return new Response(response.ok ? response.body : null, {
      status: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') ?? 'application/octet-stream',
        'Cache-Control': response.ok ? 'private, max-age=31536000, immutable' : 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  };
}

export function registerImageScheme() {
  protocol.registerSchemesAsPrivileged([{ scheme: imageScheme, privileges: { standard: true, secure: true } }]);
}

export function handleImageProtocol(options: ImageRequestHandlerOptions) {
  protocol.handle(imageScheme, createImageRequestHandler(options));
}
