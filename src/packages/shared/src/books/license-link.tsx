import { licenseLabel } from './license-label';

export function LicenseLink({ license }: { license: string }) {
  const { label, url } = licenseLabel(license);

  return url ? (
    <a href={url} target="_blank" rel="license noopener noreferrer">
      {label}
    </a>
  ) : (
    label
  );
}
