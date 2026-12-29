import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { CliError } from './cli.ts';

// Stands in for Keycloak, the only external system of the app. Accepts everybody, so it listens on localhost only.
export const people = {
  gm: { sub: 'verify-gm', name: 'Greta Gamemaster', email: 'gm@verify.example', roles: [] as string[] },
  player: { sub: 'verify-player', name: 'Paul Player', email: 'player@verify.example', roles: [] as string[] },
  admin: { sub: 'verify-admin', name: 'Ada Admin', email: 'admin@verify.example', roles: ['administrator'] },
};
export type Person = keyof typeof people;

export const publisher = { clientId: 'lorewyrm-publisher', secret: 'verify-publisher-secret' };
const publisherClaims = {
  sub: 'verify-publisher',
  preferred_username: `service-account-${publisher.clientId}`,
  realm_access: { roles: ['package-publisher'] },
};

export function parsePerson(name: string): Person {
  if (!Object.hasOwn(people, name)) {
    throw new CliError(`Unknown person "${name}".`, `Use --as ${Object.keys(people).join(', --as ')}.`, {
      exitCode: 2,
    });
  }
  return name as Person;
}

type Grant = { person: Person; nonce: string | null; challenge: string | null; redirectUri: string };

export function createIssuer(issuer: string) {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const keyId = randomUUID();
  const grants = new Map<string, Grant>();

  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  // A guest is a fresh account that nobody signs in with in the browser, so that runs side by side share no data.
  const claims = (person: Person, guest = '') => {
    const { name, roles, ...own } = people[person];
    const sub = `${own.sub}${guest && `-${guest}`}`;
    const email = guest ? own.email.replace('@', `+${guest}@`) : own.email;
    return { sub, name, email, email_verified: true, preferred_username: person, realm_access: { roles } };
  };
  const token = (subject: object, audience: string, extra: object = {}) => {
    const now = Math.floor(Date.now() / 1000);
    const payload = { iss: issuer, aud: audience, iat: now, exp: now + 36_000, ...subject, ...extra };
    const content = `${encode({ alg: 'RS256', typ: 'JWT', kid: keyId })}.${encode(payload)}`;
    return `${content}.${sign('RSA-SHA256', Buffer.from(content), privateKey).toString('base64url')}`;
  };
  const accessToken = (person: Person, guest?: string) => token(claims(person, guest), 'lorewyrm-api');

  const json = (response: ServerResponse, value: object, status = 200) => {
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value));
  };
  const redirect = (response: ServerResponse, target: URL) => response.writeHead(302, { location: target.href }).end();

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<boolean> {
    const url = new URL(request.url ?? '/', issuer);
    const query = url.searchParams;

    switch (url.pathname) {
      case '/.well-known/openid-configuration':
        json(response, {
          issuer,
          jwks_uri: `${issuer}/jwks`,
          authorization_endpoint: `${issuer}/authorize`,
          token_endpoint: `${issuer}/token`,
          userinfo_endpoint: `${issuer}/userinfo`,
          end_session_endpoint: `${issuer}/logout`,
          response_types_supported: ['code'],
          subject_types_supported: ['public'],
          id_token_signing_alg_values_supported: ['RS256'],
          code_challenge_methods_supported: ['S256'],
        });
        return true;
      case '/jwks':
        json(response, { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: keyId, use: 'sig', alg: 'RS256' }] });
        return true;
      case '/authorize': {
        const buttons = Object.entries(people).map(
          ([id, { name }]) => `<button name="person" value="${id}">${name}</button>`,
        );
        const fields = ['redirect_uri', 'state', 'nonce', 'code_challenge'].map((name) => {
          const value = (query.get(name) ?? '').replaceAll('&', '&amp;').replaceAll('"', '&quot;');
          return `<input type="hidden" name="${name}" value="${value}">`;
        });
        response.writeHead(200, { 'content-type': 'text/html' })
          .end(`<!doctype html><title>Verify issuer</title><h1>Verify issuer</h1>
            <form action="/choose">${fields.join('')}${buttons.join('')}</form>`);
        return true;
      }
      case '/choose': {
        const redirectUri = query.get('redirect_uri') ?? '';
        const target = new URL(redirectUri);
        if (!['localhost', '127.0.0.1'].includes(target.hostname)) {
          json(response, { error: 'invalid_redirect_uri' }, 400);
          return true;
        }
        const code = randomUUID();
        grants.set(code, {
          person: parsePerson(query.get('person') ?? ''),
          nonce: query.get('nonce'),
          challenge: query.get('code_challenge'),
          redirectUri,
        });
        target.searchParams.set('code', code);
        target.searchParams.set('state', query.get('state') ?? '');
        redirect(response, target);
        return true;
      }
      case '/token': {
        const form = new URLSearchParams(await readBody(request));
        if (form.get('grant_type') === 'client_credentials') {
          if (form.get('client_id') !== publisher.clientId || form.get('client_secret') !== publisher.secret) {
            json(response, { error: 'invalid_client' }, 401);
            return true;
          }
          json(response, {
            access_token: token(publisherClaims, 'lorewyrm-api'),
            token_type: 'Bearer',
            expires_in: 36_000,
          });
          return true;
        }
        const code = form.get('code') ?? '';
        const grant = grants.get(code);
        grants.delete(code);
        const challenge = createHash('sha256')
          .update(form.get('code_verifier') ?? '')
          .digest('base64url');
        if (
          !grant ||
          grant.redirectUri !== form.get('redirect_uri') ||
          (grant.challenge && grant.challenge !== challenge)
        ) {
          json(response, { error: 'invalid_grant' }, 400);
          return true;
        }
        json(response, {
          access_token: accessToken(grant.person),
          id_token: token(claims(grant.person), 'lorewyrm-web', { nonce: grant.nonce }),
          token_type: 'Bearer',
          expires_in: 36_000,
        });
        return true;
      }
      case '/userinfo': {
        const payload = (request.headers.authorization ?? '').split('.')[1] ?? '';
        const { preferred_username: person } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
          preferred_username: string;
        };
        json(response, claims(parsePerson(person)));
        return true;
      }
      case '/logout': {
        const target = new URL(query.get('post_logout_redirect_uri') ?? issuer);
        target.searchParams.set('state', query.get('state') ?? '');
        redirect(response, target);
        return true;
      }
      default:
        return false;
    }
  }

  return { handle, accessToken };
}

export async function readBody(request: IncomingMessage): Promise<string> {
  let body = '';
  for await (const chunk of request) {
    body += String(chunk);
  }
  return body;
}
