import { type LocalDateTime, ZoneId } from '@js-joda/core';
import { vi } from 'vitest';

export function fakeNow(value: LocalDateTime) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(value.atZone(ZoneId.SYSTEM).toInstant().toEpochMilli());
}
