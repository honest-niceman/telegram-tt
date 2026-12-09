import type { GlobalState } from '../types';

import { omit } from '../../util/iteratees';

export function setChatSnooze<T extends GlobalState>(
  global: T,
  chatId: string,
  snoozedUntil: number,
): T {
  const { byChatId, wokeAtByChatId } = global.snoozedChats;

  return {
    ...global,
    snoozedChats: {
      ...global.snoozedChats,
      byChatId: {
        ...byChatId,
        [chatId]: snoozedUntil,
      },
      wokeAtByChatId: chatId in wokeAtByChatId ? omit(wokeAtByChatId, [chatId]) : wokeAtByChatId,
    },
  };
}

export function clearChatSnooze<T extends GlobalState>(
  global: T,
  chatId: string,
  wokeAt?: number,
): T {
  const { byChatId, wokeAtByChatId } = global.snoozedChats;
  const hasSnooze = chatId in byChatId;
  if (!hasSnooze && wokeAt === undefined) {
    return global;
  }

  return {
    ...global,
    snoozedChats: {
      ...global.snoozedChats,
      byChatId: hasSnooze ? omit(byChatId, [chatId]) : byChatId,
      wokeAtByChatId: wokeAt !== undefined
        ? { ...wokeAtByChatId, [chatId]: wokeAt }
        : wokeAtByChatId,
    },
  };
}

export function clearChatWokeAt<T extends GlobalState>(
  global: T,
  chatId: string,
): T {
  const { wokeAtByChatId } = global.snoozedChats;
  if (!(chatId in wokeAtByChatId)) {
    return global;
  }

  return {
    ...global,
    snoozedChats: {
      ...global.snoozedChats,
      wokeAtByChatId: omit(wokeAtByChatId, [chatId]),
    },
  };
}

export function updateWakeOnNewMessages<T extends GlobalState>(
  global: T,
  wakeOnNewMessages: boolean,
): T {
  if (global.snoozedChats.wakeOnNewMessages === wakeOnNewMessages) {
    return global;
  }

  return {
    ...global,
    snoozedChats: {
      ...global.snoozedChats,
      wakeOnNewMessages,
    },
  };
}
