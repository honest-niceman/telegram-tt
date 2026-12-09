import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';

import type { ApiChat } from '../../../api/types';
import type { GlobalState } from '../../types';

const {
  mockGetServerTime,
  mockNotifyAboutSnoozeWake,
  mockScheduleSnoozeWake,
  mockUpdateFolderManager,
  mockShowNotification,
  mockDismissNotification,
  stateHolder,
  registeredHandlers,
} = vi.hoisted(() => {
  if (typeof window !== 'undefined' && !window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: undefined,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }

  return {
    mockGetServerTime: vi.fn(() => 1_000_000),
    mockNotifyAboutSnoozeWake: vi.fn(),
    mockScheduleSnoozeWake: vi.fn(),
    mockUpdateFolderManager: vi.fn(),
    mockShowNotification: vi.fn(),
    mockDismissNotification: vi.fn(),
    stateHolder: { current: undefined as unknown as GlobalState },
    registeredHandlers: {} as Record<string, ((global: any, actions: any, payload: any) => any)[]>,
  };
});

vi.mock('../../index', () => ({
  getGlobal: () => stateHolder.current,
  setGlobal: (nextGlobal: GlobalState) => {
    stateHolder.current = nextGlobal;
  },
  addActionHandler: (name: string, handler: (global: any, actions: any, payload: any) => any) => {
    registeredHandlers[name] ??= [];
    registeredHandlers[name].push(handler);
  },
  getActions: () => ({}),
}));

vi.mock('../../intervals', () => ({
  scheduleSnoozeWake: mockScheduleSnoozeWake,
}));

vi.mock('../../../util/folderManager', () => ({
  updateFolderManager: mockUpdateFolderManager,
}));

vi.mock('../../../util/notifications', () => ({
  closeMessageNotifications: vi.fn(),
  notifyAboutMessage: vi.fn(),
  notifyAboutSnoozeWake: mockNotifyAboutSnoozeWake,
}));

vi.mock('../../../util/serverTime', () => ({
  getServerTime: mockGetServerTime,
}));

vi.mock('../../../util/establishMultitabRole', () => ({
  getCurrentTabId: () => 1,
  subscribeToMasterChange: vi.fn(),
}));

vi.mock('../../../util/localization', () => ({
  getTranslationFn: () => Object.assign(
    (key: string) => key,
    { code: 'en', timeFormat: '24h', isRtl: false },
  ),
}));

import '../apiUpdaters/chats';
import './snooze';

import { leaveChat, removeChatFromChatLists } from '../../reducers/chats';
import { clearChatSnooze, setChatSnooze } from '../../reducers/snooze';

function createTestChat(id: string, overrides: Partial<ApiChat> = {}): ApiChat {
  return {
    id,
    title: `Chat ${id}`,
    type: 'chatTypePrivate',
    isListed: true,
    ...overrides,
  };
}

function createTestGlobal(overrides: Partial<{
  chats: Record<string, ApiChat>;
  activeListIds: string[];
  archivedListIds: string[];
  snoozedByChatId: Record<string, number>;
  wokeAtByChatId: Record<string, number>;
  isMasterFocused: boolean;
  notifications: { localId: string }[];
}> = {}): GlobalState {
  const chats = overrides.chats ?? {
    101: createTestChat('101'),
    102: createTestChat('102'),
  };

  return {
    currentUserId: '1',
    chats: {
      byId: chats,
      fullInfoById: {},
      listIds: {
        active: overrides.activeListIds ?? Object.keys(chats),
        archived: overrides.archivedListIds ?? [],
        saved: [],
      },
      orderedPinnedIds: {},
      isFullyLoaded: {},
      lastMessageIds: { all: {}, saved: {} },
      notifyExceptionById: {},
      topicsInfoById: {},
    },
    messages: {
      byChatId: {},
    },
    messageWidgetStorage: {},
    users: {
      byId: {},
      statusesById: {},
      fullInfoById: {},
    },
    snoozedChats: {
      byChatId: overrides.snoozedByChatId ?? {},
      wokeAtByChatId: overrides.wokeAtByChatId ?? {},
      wakeOnNewMessages: true,
    },
    byTabId: {
      1: {
        id: 1,
        isMasterTab: true,
        isBlurred: overrides.isMasterFocused === false,
        notifications: overrides.notifications ?? [],
      },
    },
  } as unknown as GlobalState;
}

function createMockActions() {
  return {
    showNotification: mockShowNotification.mockImplementation((payload: any) => {
      const tabId = payload.tabId ?? 1;
      const tab = stateHolder.current.byTabId[tabId];
      tab.notifications = [...tab.notifications, payload];
    }),
    dismissNotification: mockDismissNotification.mockImplementation((payload: any) => {
      const tabId = payload.tabId ?? 1;
      const tab = stateHolder.current.byTabId[tabId];
      tab.notifications = tab.notifications.filter((n) => n.localId !== payload.localId);
    }),
  };
}

function dispatchAction(name: string, payload?: any) {
  const actions = createMockActions();
  const handlers = registeredHandlers[name] || [];
  handlers.forEach((handler) => {
    const result = handler(stateHolder.current, actions, payload);
    if (result) {
      stateHolder.current = result;
    }
  });
}

describe('snooze actions and reducers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetServerTime.mockReturnValue(1_000_000);
    stateHolder.current = createTestGlobal();
  });

  describe('Undo race guards (#6)', () => {
    it('unsnoozes when Undo matches the current snoozedUntil', () => {
      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_003_600 });
      expect(stateHolder.current.snoozedChats.byChatId['101']).toBe(1_003_600);

      const toast = mockShowNotification.mock.calls[0][0];
      expect(toast.action).toEqual({
        action: 'unsnoozeChat',
        payload: { chatId: '101', expectedSnoozedUntil: 1_003_600, tabId: 1 },
      });

      dispatchAction(toast.action.action, toast.action.payload);
      expect(stateHolder.current.snoozedChats.byChatId['101']).toBeUndefined();
    });

    it('ignores stale Undo from an earlier snooze after the chat was re-snoozed', () => {
      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_003_600 });
      const firstUndo = mockShowNotification.mock.calls[0][0].action;

      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_010_800 });
      expect(stateHolder.current.snoozedChats.byChatId['101']).toBe(1_010_800);

      // Firing stale Undo from the first snooze must not cancel the new 3-hour snooze
      dispatchAction(firstUndo.action, firstUndo.payload);
      expect(stateHolder.current.snoozedChats.byChatId['101']).toBe(1_010_800);
    });

    it('ignores stale Undo from a re-snooze after a subsequent re-snooze', () => {
      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_003_600 });
      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_010_800 });
      const secondUndo = mockShowNotification.mock.calls[1][0].action;

      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_050_000 });
      dispatchAction(secondUndo.action, secondUndo.payload);
      expect(stateHolder.current.snoozedChats.byChatId['101']).toBe(1_050_000);
    });

    it('clears snooze when Undo restores a previous deadline that has already expired', () => {
      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_000_030 });
      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_003_600 });
      const reSnoozeUndo = mockShowNotification.mock.calls[1][0].action;

      // Advance time past the first snooze deadline (1_000_030)
      mockGetServerTime.mockReturnValue(1_000_040);

      dispatchAction(reSnoozeUndo.action, reSnoozeUndo.payload);
      expect(stateHolder.current.snoozedChats.byChatId['101']).toBeUndefined();
    });

    it('does not clear an existing snooze when a direct snoozeChat receives a past timestamp', () => {
      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_003_600 });
      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 999_000 });
      expect(stateHolder.current.snoozedChats.byChatId['101']).toBe(1_003_600);
    });
  });

  describe('Single-toast replacement (V2)', () => {
    it('dismisses the previous snooze toast before showing a new one', () => {
      dispatchAction('snoozeChat', { chatId: '101', snoozedUntil: 1_003_600 });
      expect(stateHolder.current.byTabId[1].notifications).toHaveLength(1);

      dispatchAction('snoozeChat', { chatId: '102', snoozedUntil: 1_003_600 });
      expect(mockDismissNotification).toHaveBeenCalledTimes(1);
      expect(stateHolder.current.byTabId[1].notifications).toHaveLength(1);
    });
  });

  describe('Deleted and left chat cleanup (#4)', () => {
    it('clears snoozedChats and wokeAtByChatId when removing a chat from all lists', () => {
      let state = createTestGlobal({
        snoozedByChatId: { 101: 1_003_600, 102: 1_003_600 },
        wokeAtByChatId: { 101: 999_900, 102: 999_900 },
      });

      state = removeChatFromChatLists(state, '101');
      expect(state.snoozedChats.byChatId['101']).toBeUndefined();
      expect(state.snoozedChats.wokeAtByChatId['101']).toBeUndefined();
      expect(state.snoozedChats.byChatId['102']).toBe(1_003_600);
    });

    it('preserves snooze state when removing only from saved dialogs', () => {
      let state = createTestGlobal({
        snoozedByChatId: { 101: 1_003_600 },
        wokeAtByChatId: { 101: 999_900 },
      });

      state = removeChatFromChatLists(state, '101', 'saved');
      expect(state.snoozedChats.byChatId['101']).toBe(1_003_600);
      expect(state.snoozedChats.wokeAtByChatId['101']).toBe(999_900);
    });

    it('clears snooze state on leaveChat', () => {
      let state = createTestGlobal({
        snoozedByChatId: { 101: 1_003_600 },
        wokeAtByChatId: { 101: 999_900 },
      });

      state = leaveChat(state, '101');
      expect(state.snoozedChats.byChatId['101']).toBeUndefined();
      expect(state.snoozedChats.wokeAtByChatId['101']).toBeUndefined();
    });

    it('silently clears snooze without toast or notification when waking a deleted or left chat', () => {
      stateHolder.current = createTestGlobal({
        chats: {
          101: createTestChat('101', { isNotJoined: true }),
          102: createTestChat('102'),
        },
        activeListIds: [],
        snoozedByChatId: { 101: 999_000, 102: 999_000 },
        isMasterFocused: false,
      });

      dispatchAction('wakeDueSnoozedChats');
      expect(stateHolder.current.snoozedChats.byChatId).toEqual({});
      expect(stateHolder.current.snoozedChats.wokeAtByChatId).toEqual({});
      expect(mockShowNotification).not.toHaveBeenCalled();
      expect(mockNotifyAboutSnoozeWake).not.toHaveBeenCalled();
    });
  });

  describe('Server updateDialogSnooze and notification dedup (#2, #7)', () => {
    it('records wokeAt in clearChatSnooze even if chat was not in local byChatId', () => {
      const state = createTestGlobal();
      const next = clearChatSnooze(state, '101', 1_000_000);
      expect(next.snoozedChats.wokeAtByChatId['101']).toBe(1_000_000);
    });

    it('handles updateDialogSnooze with wokeByTimer (toast, wokeAt, no Web Notification when focused)', () => {
      stateHolder.current = createTestGlobal({
        snoozedByChatId: { 101: 1_003_600 },
        isMasterFocused: true,
      });

      dispatchAction('apiUpdate', {
        '@type': 'updateDialogSnooze',
        chatId: '101',
        wokeByTimer: true,
      });

      expect(stateHolder.current.snoozedChats.byChatId['101']).toBeUndefined();
      expect(stateHolder.current.snoozedChats.wokeAtByChatId['101']).toBe(1_000_000);
      expect(mockShowNotification).toHaveBeenCalledTimes(1);
      expect(mockShowNotification.mock.calls[0][0].message).toEqual({
        key: 'SnoozeChatWokeToast',
        variables: { chat: 'Chat 101' },
      });
      expect(mockNotifyAboutSnoozeWake).not.toHaveBeenCalled();
      expect(mockUpdateFolderManager).toHaveBeenCalled();
    });

    it('sends Web Notification on timer wake when no tab is focused', () => {
      stateHolder.current = createTestGlobal({
        snoozedByChatId: { 101: 1_003_600 },
        isMasterFocused: false,
      });

      dispatchAction('apiUpdate', {
        '@type': 'updateDialogSnooze',
        chatId: '101',
        wokeByTimer: true,
      });

      expect(stateHolder.current.snoozedChats.wokeAtByChatId['101']).toBe(1_000_000);
      expect(mockShowNotification).toHaveBeenCalledTimes(1);
      expect(mockNotifyAboutSnoozeWake).toHaveBeenCalledTimes(1);
      expect(mockNotifyAboutSnoozeWake).toHaveBeenCalledWith(stateHolder.current.chats.byId['101']);
    });

    it('does not wake the chat again when the wokeByTimer update is repeated', () => {
      stateHolder.current = createTestGlobal({
        snoozedByChatId: { 101: 1_003_600 },
        isMasterFocused: true,
      });

      const update = { '@type': 'updateDialogSnooze', chatId: '101', wokeByTimer: true } as const;
      dispatchAction('apiUpdate', update);
      dispatchAction('apiUpdate', update);

      expect(mockShowNotification).toHaveBeenCalledTimes(1);
    });

    it('shows one toast for chats that wake together', () => {
      stateHolder.current = createTestGlobal({
        snoozedByChatId: { 101: 999_000, 102: 999_000 },
        isMasterFocused: true,
      });

      dispatchAction('wakeDueSnoozedChats');

      expect(stateHolder.current.snoozedChats.byChatId).toEqual({});
      expect(mockShowNotification).toHaveBeenCalledTimes(1);
      expect(mockShowNotification.mock.calls[0][0].message).toEqual({
        key: 'SnoozeChatsWokeToast',
        variables: { count: 2 },
        options: { pluralValue: 2 },
      });
    });

    it('clears snooze silently on manual updateDialogSnooze without wokeByTimer', () => {
      stateHolder.current = setChatSnooze(createTestGlobal(), '101', 1_003_600);

      dispatchAction('apiUpdate', {
        '@type': 'updateDialogSnooze',
        chatId: '101',
      });

      expect(stateHolder.current.snoozedChats.byChatId['101']).toBeUndefined();
      expect(stateHolder.current.snoozedChats.wokeAtByChatId['101']).toBeUndefined();
      expect(mockShowNotification).not.toHaveBeenCalled();
      expect(mockNotifyAboutSnoozeWake).not.toHaveBeenCalled();
    });
  });
});
