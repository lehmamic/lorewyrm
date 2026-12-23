export type UploadTarget = { issuer: string; apiUrl: string };

const targets: Record<string, UploadTarget> = {
  local: {
    issuer: 'https://auth.lehmamic.ch/realms/lorewyrm-local',
    apiUrl: 'http://localhost:5280',
  },
  production: {
    issuer: 'https://auth.lehmamic.ch/realms/lorewyrm',
    apiUrl: 'https://lorewyrm.lehmamic.ch',
  },
};

export function uploadTarget(name: string, environment: NodeJS.ProcessEnv = process.env): UploadTarget {
  const defaults = Object.hasOwn(targets, name) ? targets[name] : undefined;
  if (!defaults) {
    throw new Error(`Unknown target "${name}", use ${Object.keys(targets).join(' or ')}.`);
  }

  const target = {
    issuer: environment['LOREWYRM_ISSUER'] || environment['DMTOOL_ISSUER'] || defaults.issuer,
    apiUrl: environment['LOREWYRM_API_URL'] || environment['DMTOOL_API_URL'] || defaults.apiUrl,
  };
  for (const address of [target.issuer, target.apiUrl]) {
    if (!URL.canParse(address)) {
      throw new Error(`${address} is no valid address.`);
    }
    const { protocol, hostname } = new URL(address);
    if (protocol !== 'https:' && !(protocol === 'http:' && ['localhost', '127.0.0.1'].includes(hostname))) {
      throw new Error(`${address} must use https; plain http is only allowed for localhost.`);
    }
  }
  return target;
}
