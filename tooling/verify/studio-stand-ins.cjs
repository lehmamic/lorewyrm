/* eslint-disable @typescript-eslint/no-require-imports */
// Loaded into the main process of the Studio before its own code: keeps everything it does outside its window away from this computer.
const { mkdirSync } = require('node:fs');
const { basename, join } = require('node:path');

const { clipboard, dialog, Notification, safeStorage, shell } = require('electron');

const { issuer, serverUrl, person, downloads } = JSON.parse(process.env.VERIFY_STUDIO);
const report = (event) => console.debug(`verify:${JSON.stringify(event)}`);
const say = (text) => report({ kind: 'message', text });

// The key chain would ask for a password, and the tokens are worth nothing outside this instance.
safeStorage.isEncryptionAvailable = () => true;
safeStorage.encryptString = (text) => Buffer.from(text, 'utf8');
safeStorage.decryptString = (data) => data.toString('utf8');

let copied = '';
clipboard.writeText = (text) => {
  copied = text;
  say(`Copied: ${text}`);
};
clipboard.readText = () => copied;

Notification.isSupported = () => false;

dialog.showSaveDialog = async (...args) => {
  const { defaultPath = 'file' } = args.at(-1) ?? {};
  mkdirSync(downloads, { recursive: true });
  const filePath = join(downloads, basename(defaultPath));
  say(`Saved: ${filePath}`);
  return { canceled: false, filePath };
};

const originalFetch = globalThis.fetch;

shell.openExternal = async (address) => {
  const url = new URL(address);
  if (url.origin !== new URL(issuer).origin) {
    say(`Opened in the browser: ${address}`);
    return;
  }
  // The person who would click their name on the page of the issuer.
  url.pathname = '/choose';
  url.searchParams.set('person', person);
  originalFetch(url).catch((error) => console.error('The sign-in did not come back to the Studio', error));
};

let nextId = 0;
globalThis.fetch = async (input, init) => {
  const id = (nextId += 1);
  const url = String(input instanceof Request ? input.url : input);
  const body = typeof init?.body === 'string' ? init.body : '';
  report({ kind: 'request', id, method: init?.method ?? 'GET', url, body: body.slice(0, 2_000) });
  try {
    // Set for the step "offline".
    if (globalThis.verifyOffline && url.startsWith(`${serverUrl}/`)) {
      throw new TypeError('the connection is cut');
    }
    const response = await originalFetch(input, init);
    report({ kind: 'response', id, result: String(response.status) });
    return response;
  } catch (error) {
    report({ kind: 'response', id, result: `failed (${error.message})` });
    throw error;
  }
};
