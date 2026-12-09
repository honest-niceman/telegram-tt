import type { LangFn } from './localization';

import { MAX_INT_32 } from '../config';
import { HOUR } from './dates/units';
import { formatDateTime, isSameLocalDay, secondsToDate } from './localization/dateFormat';
import { getServerTime } from './serverTime';

export type SnoozePresetKey = 'in1Hour' | 'in3Hours' | 'tomorrowMorning' | 'nextWeek';

export const SNOOZE_PRESET_KEYS: readonly SnoozePresetKey[] = [
  'in1Hour',
  'in3Hours',
  'tomorrowMorning',
  'nextWeek',
];

const MORNING_HOUR = 9;
const MILLISECONDS_IN_DAY = 24 * 60 * 60 * 1000;
const WEEKDAY_WINDOW_DAYS = 6;

export function getSnoozePresetTimestamp(preset: SnoozePresetKey, nowMs = getServerTime() * 1000): number {
  const nowSeconds = Math.floor(nowMs / 1000);

  switch (preset) {
    case 'in1Hour':
      return nowSeconds + HOUR;
    case 'in3Hours':
      return nowSeconds + 3 * HOUR;
    case 'tomorrowMorning': {
      const target = new Date(nowMs);
      target.setDate(target.getDate() + 1);
      target.setHours(MORNING_HOUR, 0, 0, 0);
      return Math.floor(target.getTime() / 1000);
    }
    case 'nextWeek': {
      const target = new Date(nowMs);
      const dayOfWeek = target.getDay();
      // Sunday (0) -> +1 day (Monday); Monday (1) -> +7 days (next Monday)
      const daysUntilMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
      target.setDate(target.getDate() + daysUntilMonday);
      target.setHours(MORNING_HOUR, 0, 0, 0);
      return Math.floor(target.getTime() / 1000);
    }
  }
}

export function getDueSnoozedChatIds(
  byChatId: Record<string, number>,
  nowSeconds = getServerTime(),
): string[] {
  return Object.entries(byChatId)
    .filter(([, snoozedUntil]) => snoozedUntil <= nowSeconds)
    .sort(([chatIdA, untilA], [chatIdB, untilB]) => (untilA - untilB) || chatIdA.localeCompare(chatIdB))
    .map(([chatId]) => chatId);
}

export function getNextSnoozeWakeDelayMs(
  byChatId: Record<string, number>,
  nowSeconds = getServerTime(),
): number | undefined {
  let nearestUntil: number | undefined;
  Object.values(byChatId).forEach((snoozedUntil) => {
    if (nearestUntil === undefined || snoozedUntil < nearestUntil) {
      nearestUntil = snoozedUntil;
    }
  });

  if (nearestUntil === undefined) {
    return undefined;
  }

  const delayMs = (nearestUntil - nowSeconds) * 1000;
  return Math.min(Math.max(delayMs, 0), MAX_INT_32);
}

export function shouldWakeOnIncomingMessage({
  isSnoozed,
  isOutgoing,
  wakeOnNewMessages,
}: {
  isSnoozed: boolean;
  isOutgoing: boolean;
  wakeOnNewMessages: boolean;
}): boolean {
  return isSnoozed && !isOutgoing && wakeOnNewMessages;
}

export function formatSnoozeTime(
  lang: LangFn,
  snoozedUntil: number,
  anchorDate = secondsToDate(getServerTime()),
): string {
  const target = secondsToDate(snoozedUntil);

  if (isSameLocalDay(target, anchorDate)) {
    return formatDateTime(lang, target, { time: 'short' });
  }

  const dayDiff = getLocalCalendarDayDiff(target, anchorDate);
  if (dayDiff >= 1 && dayDiff <= WEEKDAY_WINDOW_DAYS) {
    return formatDateTime(lang, target, { weekday: 'short', time: 'short' });
  }

  return formatDateTime(lang, target, {
    date: 'short',
    time: 'short',
    includeYear: target.getFullYear() !== anchorDate.getFullYear(),
  });
}

function getLocalCalendarDayDiff(target: Date, anchor: Date): number {
  const targetDayUtc = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const anchorDayUtc = Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  return Math.round((targetDayUtc - anchorDayUtc) / MILLISECONDS_IN_DAY);
}
