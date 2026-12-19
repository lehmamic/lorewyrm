import { expect, it } from 'vitest';

import { isNothingPublished } from './is-nothing-published';

const latestMessage = 'Unable to find latest version on GitHub (…): ';

it.each([
  ['ERR_UPDATER_CHANNEL_FILE_NOT_FOUND', 'Cannot find latest-mac.yml in the latest release artifacts', true],
  ['ERR_UPDATER_NO_PUBLISHED_VERSIONS', 'No published versions on GitHub', true],
  ['ERR_UPDATER_LATEST_VERSION_NOT_FOUND', `${latestMessage}HttpError: 404 "Not Found"`, true],
  ['ERR_UPDATER_LATEST_VERSION_NOT_FOUND', `${latestMessage}HttpError: 403 rate limit`, false],
  ['ERR_UPDATER_LATEST_VERSION_NOT_FOUND', `${latestMessage}Error: net::ERR_CONNECTION_RESET`, false],
  ['ERR_UPDATER_INVALID_RELEASE_FEED', `Cannot parse releases feed: Error: ${latestMessage}`, false],
  [undefined, 'Cannot find latest-mac.yml in the latest release artifacts', false],
])('reads %s with "%s" as nothing published: %s', (code, message, expected) => {
  expect(isNothingPublished(Object.assign(new Error(message), { code }))).toBe(expected);
});

it('does not fail on other values', () => {
  expect(isNothingPublished(null)).toBe(false);
  expect(isNothingPublished('offline')).toBe(false);
});
