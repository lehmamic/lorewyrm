const nothingPublishedCodes = ['ERR_UPDATER_CHANNEL_FILE_NOT_FOUND', 'ERR_UPDATER_NO_PUBLISHED_VERSIONS'];

export function isNothingPublished(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  return (
    nothingPublishedCodes.includes(String(code)) ||
    (code === 'ERR_UPDATER_LATEST_VERSION_NOT_FOUND' && /HttpError: 404\b/.test(String(message)))
  );
}
