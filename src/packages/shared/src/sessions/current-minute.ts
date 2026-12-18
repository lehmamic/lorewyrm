import { LocalDateTime } from '@js-joda/core';

export const currentMinute = () => LocalDateTime.now().withSecond(0).withNano(0);
