import type { GlobalState } from '../types';

export function selectSnoozedUntil<T extends GlobalState>(
  global: T,
  chatId: string,
): number | undefined {
  return global.snoozedChats.byChatId[chatId];
}

export function selectIsChatSnoozed<T extends GlobalState>(
  global: T,
  chatId: string,
): boolean {
  return Boolean(global.snoozedChats.byChatId[chatId]);
}

export function selectChatWokeAt<T extends GlobalState>(
  global: T,
  chatId: string,
): number | undefined {
  return global.snoozedChats.wokeAtByChatId[chatId];
}

export function selectWakeOnNewMessages<T extends GlobalState>(
  global: T,
): boolean {
  return global.snoozedChats.wakeOnNewMessages;
}

export function selectSnoozedChatsCount<T extends GlobalState>(
  global: T,
): number {
  return Object.keys(global.snoozedChats.byChatId).length;
}
