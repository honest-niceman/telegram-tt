import type { RequiredGlobalActions } from '../../index';
import type { ActionPayloads, ActionReturnType, GlobalState } from '../../types';

import { ARCHIVED_FOLDER_ID } from '../../../config';
import { getCurrentTabId } from '../../../util/establishMultitabRole';
import { updateFolderManager } from '../../../util/folderManager';
import generateUniqueId from '../../../util/generateUniqueId';
import { getTranslationFn } from '../../../util/localization';
import { notifyAboutSnoozeWake } from '../../../util/notifications';
import { getServerTime } from '../../../util/serverTime';
import { formatSnoozeTime, getDueSnoozedChatIds } from '../../../util/snooze';
import { getChatTitle, runForFocusedTabs } from '../../helpers';
import { addActionHandler, setGlobal } from '../../index';
import { scheduleSnoozeWake } from '../../intervals';
import {
  clearChatSnooze,
  clearChatWokeAt,
  setChatSnooze,
  updateWakeOnNewMessages,
} from '../../reducers';
import {
  selectChat,
  selectIsChatSnoozed,
  selectSnoozedUntil,
  selectTabState,
} from '../../selectors';

const SNOOZE_NOTIFICATION_ID_PREFIX = 'snooze-';

function showSnoozeNotification(
  global: GlobalState,
  actions: RequiredGlobalActions,
  payload: Omit<ActionPayloads['showNotification'], 'localId'>,
) {
  const tabId = payload.tabId ?? getCurrentTabId();
  const { notifications } = selectTabState(global, tabId);
  notifications.forEach((notification) => {
    if (notification.localId.startsWith(SNOOZE_NOTIFICATION_ID_PREFIX)) {
      actions.dismissNotification({ localId: notification.localId, tabId });
    }
  });

  actions.showNotification({
    ...payload,
    localId: `${SNOOZE_NOTIFICATION_ID_PREFIX}${generateUniqueId()}`,
    className: payload.className ? `${payload.className} snooze-toast` : 'snooze-toast',
    tabId,
  });
}

function isChatEligibleForSnoozeWake(global: GlobalState, chatId: string): boolean {
  const chat = selectChat(global, chatId);
  if (!chat || chat.isNotJoined) return false;

  const listType = chat.folderId === ARCHIVED_FOLDER_ID ? 'archived' : 'active';
  const listIds = global.chats.listIds[listType];
  if (listIds && !listIds.includes(chatId)) {
    return false;
  }

  return true;
}

export function wakeSnoozedChatsByTimer(
  global: GlobalState,
  actions: RequiredGlobalActions,
  chatIds: string[],
  nowSeconds: number,
) {
  if (!chatIds.length) {
    scheduleSnoozeWake(global);
    return;
  }

  const wokenChatIds: string[] = [];

  chatIds.forEach((chatId) => {
    if (isChatEligibleForSnoozeWake(global, chatId)) {
      global = clearChatSnooze(global, chatId, nowSeconds);
      wokenChatIds.push(chatId);
    } else {
      global = clearChatSnooze(global, chatId);
      global = clearChatWokeAt(global, chatId);
    }
  });

  setGlobal(global);
  updateFolderManager(global);
  scheduleSnoozeWake(global);

  const wokenChats = wokenChatIds.map((chatId) => selectChat(global, chatId)).filter(Boolean);
  if (!wokenChats.length) return;

  // Chats waking together share one toast: a stack would cover the top of the list
  const [firstChat] = wokenChats;
  const isSingle = wokenChats.length === 1;
  const lang = getTranslationFn();
  const showWokeToast = (tabId: number) => {
    showSnoozeNotification(global, actions, {
      icon: 'clock',
      message: isSingle ? {
        key: 'SnoozeChatWokeToast',
        variables: { chat: getChatTitle(lang, firstChat, firstChat.id === global.currentUserId) },
      } : {
        key: 'SnoozeChatsWokeToast',
        variables: { count: wokenChats.length },
        options: { pluralValue: wokenChats.length },
      },
      ...(isSingle && {
        actionText: { key: 'Open' },
        action: {
          action: 'openChat',
          payload: { id: firstChat.id, tabId },
        },
      }),
      tabId,
    });
  };

  let hasShownInFocusedTab = false;
  runForFocusedTabs(global, (tabId) => {
    hasShownInFocusedTab = true;
    showWokeToast(tabId);
  });

  if (!hasShownInFocusedTab) {
    showWokeToast(getCurrentTabId());
    wokenChats.forEach((chat) => {
      void notifyAboutSnoozeWake(chat);
    });
  }
}

addActionHandler('snoozeChat', (global, actions, payload): ActionReturnType => {
  const {
    chatId, snoozedUntil, isSilent, expectedSnoozedUntil, tabId = getCurrentTabId(),
  } = payload;

  if (expectedSnoozedUntil !== undefined && selectSnoozedUntil(global, chatId) !== expectedSnoozedUntil) {
    return undefined;
  }

  if (snoozedUntil <= getServerTime()) {
    if (expectedSnoozedUntil !== undefined) {
      global = clearChatSnooze(global, chatId);
      setGlobal(global);
      updateFolderManager(global);
      scheduleSnoozeWake(global);
    }
    return undefined;
  }

  const previousSnoozedUntil = selectSnoozedUntil(global, chatId);

  global = setChatSnooze(global, chatId, snoozedUntil);
  setGlobal(global);
  updateFolderManager(global);
  scheduleSnoozeWake(global);

  // Server sync integration point (see docs/SNOOZE_PROTOCOL.md):
  // void callApi('snoozeDialog', { chat, untilDate: snoozedUntil });

  if (!isSilent) {
    const lang = getTranslationFn();
    const formattedTime = formatSnoozeTime(lang, snoozedUntil);

    showSnoozeNotification(global, actions, {
      icon: 'clock',
      // The date picker is a dialog owned by the chat row, which snoozing unmounts.
      // A toast placed inside that dialog would vanish with it.
      containerSelector: '#portals',
      message: {
        key: 'SnoozeChatToast',
        variables: { time: formattedTime },
      },
      actionText: { key: 'Undo' },
      action: previousSnoozedUntil !== undefined
        ? {
          action: 'snoozeChat',
          payload: {
            chatId,
            snoozedUntil: previousSnoozedUntil,
            expectedSnoozedUntil: snoozedUntil,
            isSilent: true,
            tabId,
          },
        }
        : {
          action: 'unsnoozeChat',
          payload: {
            chatId,
            expectedSnoozedUntil: snoozedUntil,
            tabId,
          },
        },
      tabId,
    });
  }

  return undefined;
});

addActionHandler('unsnoozeChat', (global, actions, payload): ActionReturnType => {
  const { chatId, expectedSnoozedUntil } = payload;

  if (!selectIsChatSnoozed(global, chatId)) {
    return undefined;
  }

  if (expectedSnoozedUntil !== undefined && selectSnoozedUntil(global, chatId) !== expectedSnoozedUntil) {
    return undefined;
  }

  global = clearChatSnooze(global, chatId);
  setGlobal(global);
  updateFolderManager(global);
  scheduleSnoozeWake(global);

  // Server sync integration point (see docs/SNOOZE_PROTOCOL.md):
  // void callApi('snoozeDialog', { chat });

  return undefined;
});

addActionHandler('setSnoozeWakeOnNewMessages', (global, actions, payload): ActionReturnType => {
  const { value } = payload;

  global = updateWakeOnNewMessages(global, value);

  // Server sync integration point (see docs/SNOOZE_PROTOCOL.md):
  // void callApi('updateSnoozeSettings', { keepSnoozedOnMessage: !value });

  return global;
});

addActionHandler('wakeDueSnoozedChats', (global, actions): ActionReturnType => {
  const nowSeconds = getServerTime();
  const dueChatIds = getDueSnoozedChatIds(global.snoozedChats.byChatId, nowSeconds);

  wakeSnoozedChatsByTimer(global, actions, dueChatIds, nowSeconds);

  return undefined;
});
