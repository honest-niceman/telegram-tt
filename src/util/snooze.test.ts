import { describe, expect, it } from 'vitest';

import { MAX_INT_32 } from '../config';
import {
  getDueSnoozedChatIds,
  getNextSnoozeWakeDelayMs,
  getSnoozePresetTimestamp,
  shouldWakeOnIncomingMessage,
} from './snooze';

describe('snooze utilities', () => {
  describe('getSnoozePresetTimestamp', () => {
    it('calculates in1Hour and in3Hours accurately', () => {
      const now = new Date(2026, 3, 15, 14, 25, 0); // Wed Apr 15 2026 14:25
      const nowSec = Math.floor(now.getTime() / 1000);

      expect(getSnoozePresetTimestamp('in1Hour', now.getTime())).toBe(nowSec + 3600);
      expect(getSnoozePresetTimestamp('in3Hours', now.getTime())).toBe(nowSec + 3 * 3600);
    });

    it('handles midnight rollover for in1Hour and in3Hours', () => {
      const lateNight = new Date(2026, 3, 30, 23, 30, 0); // Thu Apr 30 2026 23:30
      const in1HourDate = new Date(getSnoozePresetTimestamp('in1Hour', lateNight.getTime()) * 1000);
      const in3HoursDate = new Date(getSnoozePresetTimestamp('in3Hours', lateNight.getTime()) * 1000);

      expect(in1HourDate.getFullYear()).toBe(2026);
      expect(in1HourDate.getMonth()).toBe(4); // May
      expect(in1HourDate.getDate()).toBe(1);
      expect(in1HourDate.getHours()).toBe(0);
      expect(in1HourDate.getMinutes()).toBe(30);

      expect(in3HoursDate.getMonth()).toBe(4);
      expect(in3HoursDate.getDate()).toBe(1);
      expect(in3HoursDate.getHours()).toBe(2);
      expect(in3HoursDate.getMinutes()).toBe(30);
    });

    it('resolves tomorrowMorning to 09:00 next calendar day, including across year boundary', () => {
      const newYearsEve = new Date(2026, 11, 31, 22, 45, 0); // Dec 31 2026 22:45
      const result = new Date(getSnoozePresetTimestamp('tomorrowMorning', newYearsEve.getTime()) * 1000);

      expect(result.getFullYear()).toBe(2027);
      expect(result.getMonth()).toBe(0); // Jan
      expect(result.getDate()).toBe(1);
      expect(result.getHours()).toBe(9);
      expect(result.getMinutes()).toBe(0);
      expect(result.getSeconds()).toBe(0);
    });

    it('resolves nextWeek from Sunday to Monday (+1 day) at 09:00', () => {
      const sunday = new Date(2026, 3, 19, 18, 0, 0); // Sun Apr 19 2026
      expect(sunday.getDay()).toBe(0);

      const result = new Date(getSnoozePresetTimestamp('nextWeek', sunday.getTime()) * 1000);
      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(3);
      expect(result.getDate()).toBe(20); // Mon Apr 20
      expect(result.getDay()).toBe(1);
      expect(result.getHours()).toBe(9);
      expect(result.getMinutes()).toBe(0);
    });

    it('resolves nextWeek from Monday to next Monday (+7 days) at 09:00', () => {
      const mondayMorning = new Date(2026, 3, 20, 8, 0, 0); // Mon Apr 20 2026 08:00
      expect(mondayMorning.getDay()).toBe(1);

      const result = new Date(getSnoozePresetTimestamp('nextWeek', mondayMorning.getTime()) * 1000);
      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(3);
      expect(result.getDate()).toBe(27); // Mon Apr 27
      expect(result.getDay()).toBe(1);
      expect(result.getHours()).toBe(9);
      expect(result.getMinutes()).toBe(0);
    });

    it('resolves nextWeek from mid-week (Wednesday) to upcoming Monday at 09:00', () => {
      const wednesday = new Date(2026, 3, 15, 11, 15, 0); // Wed Apr 15 2026
      expect(wednesday.getDay()).toBe(3);

      const result = new Date(getSnoozePresetTimestamp('nextWeek', wednesday.getTime()) * 1000);
      expect(result.getDate()).toBe(20); // Mon Apr 20
      expect(result.getDay()).toBe(1);
      expect(result.getHours()).toBe(9);
      expect(result.getMinutes()).toBe(0);
    });
  });

  describe('getDueSnoozedChatIds', () => {
    it('selects chats with snoozedUntil <= now sorted by snoozedUntil ascending', () => {
      const byChatId = {
        chatFuture: 2000,
        chatExact: 1000,
        chatOverdueLate: 950,
        chatOverdueEarly: 500,
      };

      expect(getDueSnoozedChatIds(byChatId, 1000)).toEqual([
        'chatOverdueEarly',
        'chatOverdueLate',
        'chatExact',
      ]);
    });

    it('returns an empty list when no chats are due', () => {
      expect(getDueSnoozedChatIds({ chatA: 1500, chatB: 3000 }, 1000)).toEqual([]);
      expect(getDueSnoozedChatIds({}, 1000)).toEqual([]);
    });
  });

  describe('getNextSnoozeWakeDelayMs', () => {
    it('returns undefined when no chats are snoozed', () => {
      expect(getNextSnoozeWakeDelayMs({}, 1000)).toBeUndefined();
    });

    it('returns 0 when a chat is already overdue', () => {
      expect(getNextSnoozeWakeDelayMs({ chatA: 900, chatB: 1500 }, 1000)).toBe(0);
    });

    it('returns delay in milliseconds to nearest wake time', () => {
      expect(getNextSnoozeWakeDelayMs({ chatA: 1600, chatB: 1120 }, 1000)).toBe(120_000);
    });

    it('clamps delays exceeding 32-bit signed int limit to MAX_INT_32', () => {
      const farFuture = 1000 + 60 * 24 * 3600; // 60 days ahead (> 24.85 days)
      expect(getNextSnoozeWakeDelayMs({ chatFar: farFuture }, 1000)).toBe(MAX_INT_32);
    });
  });

  describe('shouldWakeOnIncomingMessage', () => {
    it('wakes any snoozed chat on incoming message when wakeOnNewMessages is enabled', () => {
      expect(shouldWakeOnIncomingMessage({
        isSnoozed: true,
        isOutgoing: false,
        wakeOnNewMessages: true,
      })).toBe(true);
    });

    it('keeps snoozed chat hidden on incoming message when wakeOnNewMessages is disabled', () => {
      expect(shouldWakeOnIncomingMessage({
        isSnoozed: true,
        isOutgoing: false,
        wakeOnNewMessages: false,
      })).toBe(false);
    });

    it('never wakes on own outgoing messages', () => {
      expect(shouldWakeOnIncomingMessage({
        isSnoozed: true,
        isOutgoing: true,
        wakeOnNewMessages: true,
      })).toBe(false);
    });

    it('returns false when chat is not snoozed', () => {
      expect(shouldWakeOnIncomingMessage({
        isSnoozed: false,
        isOutgoing: false,
        wakeOnNewMessages: true,
      })).toBe(false);
    });
  });
});
