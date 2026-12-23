export type LicenseLabel = { label: string; url: string | null };

const creativeCommons: Readonly<Record<string, LicenseLabel>> = {
  'CC-BY-4.0': { label: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  'CC-BY-SA-4.0': { label: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
};

export function licenseLabel(license: string): LicenseLabel {
  return Object.hasOwn(creativeCommons, license) ? creativeCommons[license]! : { label: license, url: null };
}
