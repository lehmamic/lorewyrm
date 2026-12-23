import { DateTimeFormatter, LocalDateTime, ZoneOffset } from '@js-joda/core';

const timeFormat = DateTimeFormatter.ofPattern('yyyyMMddHHmmss');

export function devSuffix(time = LocalDateTime.now(ZoneOffset.UTC)): string {
  return `dev.${time.format(timeFormat)}`;
}

export function withPrerelease(version: string, prerelease: string): string {
  return `${version.split('-')[0]}-${prerelease}`;
}
