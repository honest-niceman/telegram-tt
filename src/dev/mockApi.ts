import type {
  ApiChat,
  ApiChatFolder,
  ApiChatFullInfo,
  ApiMessage,
  ApiPeerNotifySettings,
  ApiThreadInfo,
  ApiUser,
  ApiUserFullInfo,
  ApiUserStatus,
  OnApiUpdate,
} from '../api/types';
import type { ThreadReadState } from '../types';
import { MAIN_THREAD_ID } from '../api/types';

import { ALL_FOLDER_ID, ARCHIVED_FOLDER_ID, MUTE_INDEFINITE_TIMESTAMP } from '../config';

const CURRENT_USER_ID = '100';
const UNREAD_FOLDER_ID = 2;

const MINUTE = 60;
const HOUR = 60 * MINUTE;

const CURRENT_USER: ApiUser = {
  id: CURRENT_USER_ID,
  isMin: false,
  isSelf: true,
  isPremium: true,
  type: 'userTypeRegular',
  firstName: 'Alex',
  lastName: 'Rivera',
  usernames: [{ username: 'alexrivera', isActive: true }],
  hasUsername: true,
  phoneNumber: '14155550100',
  accessHash: '100',
  color: { type: 'regular', color: 5 },
};

const CURRENT_USER_FULL_INFO: ApiUserFullInfo = {
  bio: 'Product engineering',
};

type SeedChat = {
  chat: ApiChat;
  user?: ApiUser;
  status?: ApiUserStatus;
  isPinned?: boolean;
  isMuted?: boolean;
  unreadCount: number;
  messages: { text: string; isOutgoing?: boolean; senderId?: string; minutesAgo: number }[];
};

type MockState = {
  usersById: Record<string, ApiUser>;
  userStatusesById: Record<string, ApiUserStatus>;
  chatsById: Record<string, ApiChat>;
  messagesByChatId: Record<string, ApiMessage[]>;
  readStateByChatId: Record<string, ThreadReadState>;
  notifyExceptionById: Record<string, ApiPeerNotifySettings>;
  pinnedActiveIds: string[];
  nextMessageId: number;
  onUpdate?: OnApiUpdate;
};

let state: MockState | undefined;

function buildSeedState(): MockState {
  const nowSec = Math.floor(Date.now() / 1000);
  let nextMessageId = 1000;

  const seeds: SeedChat[] = [
    {
      chat: {
        id: '101',
        type: 'chatTypePrivate',
        title: 'Elena Rostova',
        accessHash: '101',
        isListed: true,
        color: { type: 'regular', color: 0 },
      },
      user: {
        id: '101',
        isMin: false,
        isContact: true,
        type: 'userTypeRegular',
        firstName: 'Elena',
        lastName: 'Rostova',
        usernames: [{ username: 'elenarostova', isActive: true }],
        hasUsername: true,
        phoneNumber: '14155550101',
        accessHash: '101',
        color: { type: 'regular', color: 0 },
      },
      status: { type: 'userStatusOnline', expires: nowSec + HOUR },
      isPinned: true,
      unreadCount: 0,
      messages: [
        { text: 'Morning! Did the typography tokens land in main?', minutesAgo: 185 },
        { text: 'Yes, merged last night. Ready for your pass.', isOutgoing: true, minutesAgo: 170 },
        { text: 'Sent over the updated Figma link — take a look whenever you have a minute.', minutesAgo: 14 },
      ],
    },
    {
      chat: {
        id: '102',
        type: 'chatTypePrivate',
        title: 'Marcus Chen',
        accessHash: '102',
        isListed: true,
        color: { type: 'regular', color: 1 },
      },
      user: {
        id: '102',
        isMin: false,
        isContact: true,
        type: 'userTypeRegular',
        firstName: 'Marcus',
        lastName: 'Chen',
        usernames: [{ username: 'marcuschen', isActive: true }],
        hasUsername: true,
        phoneNumber: '14155550102',
        accessHash: '102',
        color: { type: 'regular', color: 1 },
      },
      status: { type: 'userStatusRecently' },
      unreadCount: 3,
      messages: [
        { text: 'Quick heads up: the staging worker restarted cleanly.', minutesAgo: 45 },
        { text: 'I added notes on the folder caching layer to the doc.', minutesAgo: 22 },
        { text: 'Are we still on for the architecture review at 3 PM?', minutesAgo: 6 },
      ],
    },
    {
      chat: {
        id: '-100201',
        type: 'chatTypeSuperGroup',
        title: 'Product Design',
        accessHash: '201',
        isListed: true,
        membersCount: 18,
        color: { type: 'regular', color: 2 },
      },
      unreadCount: 5,
      messages: [
        { text: 'Uploaded the dark theme audit screenshots.', senderId: '101', minutesAgo: 120 },
        { text: 'Spacing on the left column header looks tight now.', senderId: '105', minutesAgo: 55 },
        {
          text: 'New icon set is ready in the shared library, please check contrast in dark mode.',
          senderId: '101',
          minutesAgo: 19,
        },
      ],
    },
    {
      chat: {
        id: '104',
        type: 'chatTypePrivate',
        title: 'Hannah Abbott',
        accessHash: '104',
        isListed: true,
        color: { type: 'regular', color: 3 },
      },
      user: {
        id: '104',
        isMin: false,
        isContact: true,
        type: 'userTypeRegular',
        firstName: 'Hannah',
        lastName: 'Abbott',
        usernames: [{ username: 'hannahabbott', isActive: true }],
        hasUsername: true,
        phoneNumber: '14155550104',
        accessHash: '104',
        color: { type: 'regular', color: 3 },
      },
      status: { type: 'userStatusRecently' },
      isMuted: true,
      unreadCount: 2,
      messages: [
        { text: 'Hey! Sharing the draft vendor quotes for next quarter.', minutesAgo: 92 },
        { text: 'Dropped the Q4 budget notes in the folder — no rush on these.', minutesAgo: 31 },
      ],
    },
    {
      chat: {
        id: '105',
        type: 'chatTypePrivate',
        title: 'David Park',
        accessHash: '105',
        isListed: true,
        color: { type: 'regular', color: 4 },
      },
      user: {
        id: '105',
        isMin: false,
        isContact: true,
        type: 'userTypeRegular',
        firstName: 'David',
        lastName: 'Park',
        usernames: [{ username: 'davidpark', isActive: true }],
        hasUsername: true,
        phoneNumber: '14155550105',
        accessHash: '105',
        color: { type: 'regular', color: 4 },
      },
      status: { type: 'userStatusOnline', expires: nowSec + HOUR },
      unreadCount: 1,
      messages: [
        { text: 'Can you confirm the shipping address for the conference badges?', minutesAgo: 48 },
      ],
    },
    {
      chat: {
        id: '-100202',
        type: 'chatTypeChannel',
        title: 'Frontend Releases',
        accessHash: '202',
        isListed: true,
        membersCount: 412,
        color: { type: 'regular', color: 5 },
      },
      unreadCount: 4,
      messages: [
        { text: 'Release v4.11: improved incremental cache hydration.', minutesAgo: 420 },
        { text: 'Release v4.12 is live: faster list virtualization and improved keyboard navigation.', minutesAgo: 74 },
      ],
    },
    {
      chat: {
        id: '107',
        type: 'chatTypePrivate',
        title: 'Sofia Lindqvist',
        accessHash: '107',
        isListed: true,
        color: { type: 'regular', color: 6 },
      },
      user: {
        id: '107',
        isMin: false,
        isContact: true,
        type: 'userTypeRegular',
        firstName: 'Sofia',
        lastName: 'Lindqvist',
        usernames: [{ username: 'sofialindqvist', isActive: true }],
        hasUsername: true,
        phoneNumber: '14155550107',
        accessHash: '107',
        color: { type: 'regular', color: 6 },
      },
      status: { type: 'userStatusLastWeek' },
      unreadCount: 1,
      messages: [
        { text: 'Thanks again for the intro yesterday! Let\'s catch up next week.', minutesAgo: 135 },
      ],
    },
    {
      chat: {
        id: '108',
        type: 'chatTypePrivate',
        title: 'Liam O\'Connor',
        accessHash: '108',
        isListed: true,
        color: { type: 'regular', color: 1 },
      },
      user: {
        id: '108',
        isMin: false,
        isContact: true,
        type: 'userTypeRegular',
        firstName: 'Liam',
        lastName: 'O\'Connor',
        usernames: [{ username: 'liamoconnor', isActive: true }],
        hasUsername: true,
        phoneNumber: '14155550108',
        accessHash: '108',
        color: { type: 'regular', color: 1 },
      },
      status: { type: 'userStatusRecently' },
      unreadCount: 0,
      messages: [
        { text: 'Did you get the invoice PDF?', minutesAgo: 340 },
        { text: 'Got it, approved and sent to finance.', isOutgoing: true, minutesAgo: 310 },
        { text: 'Sounds good, talk tomorrow!', minutesAgo: 295 },
      ],
    },
    {
      chat: {
        id: '-203',
        folderId: ARCHIVED_FOLDER_ID,
        type: 'chatTypeBasicGroup',
        title: 'Weekend Hiking',
        isListed: true,
        membersCount: 7,
        color: { type: 'regular', color: 3 },
      },
      unreadCount: 2,
      messages: [
        { text: 'Weather looks clear for Saturday morning.', senderId: '107', minutesAgo: 620 },
        { text: 'Trailhead parking fills up early on Saturday, aiming for 7:30 AM.', senderId: '102', minutesAgo: 210 },
      ],
    },
  ];

  const usersById: Record<string, ApiUser> = {
    [CURRENT_USER_ID]: CURRENT_USER,
  };
  const userStatusesById: Record<string, ApiUserStatus> = {};
  const chatsById: Record<string, ApiChat> = {};
  const messagesByChatId: Record<string, ApiMessage[]> = {};
  const readStateByChatId: Record<string, ThreadReadState> = {};
  const notifyExceptionById: Record<string, ApiPeerNotifySettings> = {};
  const pinnedActiveIds: string[] = [];

  seeds.forEach((seed) => {
    const { chat, user, status, isPinned, isMuted, unreadCount, messages } = seed;
    chatsById[chat.id] = chat;
    if (user) {
      usersById[user.id] = user;
    }
    if (status && user) {
      userStatusesById[user.id] = status;
    }
    if (isPinned) {
      pinnedActiveIds.push(chat.id);
    }
    if (isMuted) {
      notifyExceptionById[chat.id] = {
        mutedUntil: MUTE_INDEFINITE_TIMESTAMP,
        hasSound: false,
        shouldShowPreviews: true,
      };
    }

    const builtMessages: ApiMessage[] = messages.map((item) => {
      const id = nextMessageId++;
      return {
        id,
        chatId: chat.id,
        date: nowSec - item.minutesAgo * MINUTE,
        isOutgoing: Boolean(item.isOutgoing),
        senderId: item.isOutgoing ? CURRENT_USER_ID : (item.senderId ?? (user ? user.id : undefined)),
        content: {
          text: { text: item.text },
        },
      };
    });

    messagesByChatId[chat.id] = builtMessages;
    const lastId = builtMessages[builtMessages.length - 1]?.id || 0;
    const lastReadInboxId = unreadCount > 0 ? Math.max(0, lastId - unreadCount) : lastId;
    readStateByChatId[chat.id] = {
      lastReadInboxMessageId: lastReadInboxId,
      lastReadOutboxMessageId: lastId,
      unreadCount,
      unreadMentionsCount: 0,
      unreadReactionsCount: 0,
      unreadPollVotesCount: 0,
    };
  });

  return {
    usersById,
    userStatusesById,
    chatsById,
    messagesByChatId,
    readStateByChatId,
    notifyExceptionById,
    pinnedActiveIds,
    nextMessageId,
  };
}

function ensureState(): MockState {
  if (!state) {
    state = buildSeedState();
  }
  return state;
}

function buildChatListPayload(archived: boolean) {
  const s = ensureState();
  const chats = Object.values(s.chatsById).filter((chat) => (
    archived ? chat.folderId === ARCHIVED_FOLDER_ID : chat.folderId !== ARCHIVED_FOLDER_ID
  ));
  const chatIds = chats.map((chat) => chat.id);
  const messages: ApiMessage[] = [];
  const lastMessageByChatId: Record<string, number> = {};
  const threadReadStatesById: Record<string, ThreadReadState> = {};
  const threadInfos: ApiThreadInfo[] = [];

  chats.forEach((chat) => {
    const list = s.messagesByChatId[chat.id] || [];
    const last = list[list.length - 1];
    if (last) {
      messages.push(last);
      lastMessageByChatId[chat.id] = last.id;
    }
    threadInfos.push({
      isCommentsInfo: false,
      chatId: chat.id,
      threadId: MAIN_THREAD_ID,
      lastMessageId: last?.id,
    });
    if (s.readStateByChatId[chat.id]) {
      threadReadStatesById[chat.id] = { ...s.readStateByChatId[chat.id] };
    }
  });

  return {
    chatIds,
    chats,
    users: Object.values(s.usersById),
    userStatusesById: { ...s.userStatusesById },
    draftsById: {},
    aiStylesById: {},
    threadReadStatesById,
    threadInfos,
    orderedPinnedIds: archived ? [] : [...s.pinnedActiveIds],
    totalChatCount: chats.length,
    messages,
    notifyExceptionById: { ...s.notifyExceptionById },
    lastMessageByChatId,
    isFullyLoaded: true as const,
    isLastPage: true,
  };
}

function buildFoldersPayload(): {
  byId: Record<number, ApiChatFolder>;
  orderedIds: number[];
  areTagsEnabled: boolean;
} {
  const unreadFolder: ApiChatFolder = {
    id: UNREAD_FOLDER_ID,
    title: { text: 'Unread' },
    contacts: true,
    nonContacts: true,
    groups: true,
    channels: true,
    bots: true,
    excludeRead: true,
    excludeArchived: true,
    includedChatIds: [],
    excludedChatIds: [],
  };

  return {
    byId: {
      [UNREAD_FOLDER_ID]: unreadFolder,
    },
    orderedIds: [ALL_FOLDER_ID, UNREAD_FOLDER_ID],
    areTagsEnabled: false,
  };
}

function receiveMockMessage(chatId: string, text: string, options?: { isOutgoing?: boolean }) {
  const s = ensureState();
  const chat = s.chatsById[chatId];
  if (!chat || !s.onUpdate) return;

  const isOutgoing = Boolean(options?.isOutgoing);
  const nowSec = Math.floor(Date.now() / 1000);
  const id = s.nextMessageId++;
  const senderId = isOutgoing
    ? CURRENT_USER_ID
    : (chat.type === 'chatTypePrivate' ? chat.id : '101');

  const message: ApiMessage = {
    id,
    chatId,
    date: nowSec,
    isOutgoing,
    senderId,
    content: {
      text: { text },
    },
  };

  s.messagesByChatId[chatId] = [...(s.messagesByChatId[chatId] || []), message];
  if (!isOutgoing) {
    const readState = s.readStateByChatId[chatId] || { unreadCount: 0 };
    s.readStateByChatId[chatId] = {
      ...readState,
      unreadCount: (readState.unreadCount || 0) + 1,
    };
  }

  s.onUpdate({
    '@type': 'newMessage',
    chatId,
    id,
    message,
  });
}

function registerDemoHelper() {
  if (typeof window === 'undefined') return;

  window.__snoozeDemo = {
    receiveMessage: receiveMockMessage,
    listChats: () => {
      const s = ensureState();
      return Object.values(s.chatsById).map((chat) => ({
        id: chat.id,
        title: chat.title,
        isMuted: Boolean(s.notifyExceptionById[chat.id]?.mutedUntil),
        isArchived: chat.folderId === ARCHIVED_FOLDER_ID,
        unreadCount: s.readStateByChatId[chat.id]?.unreadCount || 0,
      }));
    },
  };
}

function runInMacrotask<T>(fn: () => T): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(fn());
      } catch (err) {
        reject(err);
      }
    }, 0);
  });
}

export function initMockApi(onUpdate: OnApiUpdate): Promise<void> {
  const s = ensureState();
  s.onUpdate = onUpdate;
  registerDemoHelper();

  return runInMacrotask(() => {
    onUpdate({ '@type': 'updateApiReady' });
    onUpdate({ '@type': 'updateServerTimeOffset', serverTimeOffset: 0 });
    onUpdate({
      '@type': 'updateConnectionState',
      connectionState: 'connectionStateReady',
    });
    onUpdate({
      '@type': 'updateCurrentUser',
      currentUser: CURRENT_USER,
      currentUserFullInfo: CURRENT_USER_FULL_INFO,
    });
    onUpdate({
      '@type': 'updateAuthorizationState',
      authorizationState: 'authorizationStateReady',
    });
    onUpdate({
      '@type': 'updateSession',
      sessionData: {
        mainDcId: 2,
        keys: { 2: 'mock-session-key' },
      },
    });
  });
}

export function callMockApi(fnName: string, args: unknown[]): Promise<unknown> {
  return runInMacrotask(() => executeMockApi(fnName, args));
}

function executeMockApi(fnName: string, args: unknown[]): unknown {
  const s = ensureState();
  const firstArg = (args[0] || {}) as Record<string, any>;

  switch (fnName) {
    case 'fetchChats':
      return buildChatListPayload(Boolean(firstArg.archived));

    case 'fetchSavedChats':
      return {
        chatIds: [],
        chats: [],
        users: [],
        userStatusesById: {},
        draftsById: {},
        aiStylesById: {},
        threadReadStatesById: {},
        threadInfos: [],
        orderedPinnedIds: [],
        totalChatCount: 0,
        messages: [],
        notifyExceptionById: {},
        lastMessageByChatId: {},
        isFullyLoaded: true as const,
        isLastPage: true,
      };

    case 'fetchPinnedDialogs': {
      const archived = firstArg.listType === 'archived';
      const dialogIds = archived || firstArg.listType === 'saved' ? [] : [...s.pinnedActiveIds];
      return {
        dialogIds,
        messages: [],
        chats: [],
        users: [],
      };
    }

    case 'fetchChatFolders':
      return buildFoldersPayload();

    case 'fetchRecommendedChatFolders':
      return [];

    case 'fetchNotifyDefaultSettings':
      return {
        users: { hasSound: true, shouldShowPreviews: true },
        groups: { hasSound: true, shouldShowPreviews: true },
        channels: { hasSound: true, shouldShowPreviews: true },
      };

    case 'fetchPeerColors':
      return {
        colors: {
          0: { colors: ['#D45246'] },
          1: { colors: ['#F68136'] },
          2: { colors: ['#6C61DF'] },
          3: { colors: ['#46BA43'] },
          4: { colors: ['#5CAFFA'] },
          5: { colors: ['#408ACF'] },
          6: { colors: ['#D95574'] },
        },
        hash: 1,
      };

    case 'fetchPeerProfileColors':
      return {
        colors: {},
        hash: 1,
      };

    case 'fetchContactSignUpSetting':
      return false;

    case 'fetchCurrentUser':
      s.onUpdate?.({
        '@type': 'updateCurrentUser',
        currentUser: CURRENT_USER,
        currentUserFullInfo: CURRENT_USER_FULL_INFO,
      });
      return undefined;

    case 'fetchMessages': {
      const chatId = firstArg.chat?.id as string | undefined;
      const messages = chatId ? [...(s.messagesByChatId[chatId] || [])] : [];
      return {
        messages,
        users: Object.values(s.usersById),
        chats: Object.values(s.chatsById),
        count: messages.length,
        topics: [],
      };
    }

    case 'fetchChat': {
      const chatId = firstArg.chatId as string | undefined;
      return chatId ? s.chatsById[chatId] : undefined;
    }

    case 'fetchFullChat': {
      const chat = firstArg.chat as ApiChat | undefined;
      if (!chat) return undefined;
      const fullInfo: ApiChatFullInfo = {
        about: chat.type === 'chatTypeChannel'
          ? 'Product release announcements.'
          : 'Demo conversation for Snooze Chat.',
      };
      return {
        fullInfo,
        chats: [],
        userStatusesById: { ...s.userStatusesById },
        membersCount: chat.membersCount,
      };
    }

    case 'fetchFullUser':
      return {
        fullInfo: {},
        user: firstArg.id ? s.usersById[firstArg.id] : undefined,
        users: [],
        chats: [],
        userStatusesById: {},
      };

    case 'sendMessage': {
      const chat = firstArg.chat as ApiChat | undefined;
      const text = (firstArg.text as string | undefined) || '';
      const localMessage = firstArg.localMessage as ApiMessage | undefined;
      if (!chat) return undefined;

      const id = s.nextMessageId++;
      const message: ApiMessage = {
        ...(localMessage || {
          chatId: chat.id,
          date: Math.floor(Date.now() / 1000),
          isOutgoing: true,
          senderId: CURRENT_USER_ID,
          content: { text: { text } },
        }),
        id,
        sendingState: undefined,
      };
      s.messagesByChatId[chat.id] = [...(s.messagesByChatId[chat.id] || []), message];

      if (localMessage && s.onUpdate) {
        s.onUpdate({
          '@type': 'updateMessageSendSucceeded',
          chatId: chat.id,
          localId: localMessage.id,
          message,
        });
      }
      return undefined;
    }

    case 'markMessageListRead': {
      const chat = firstArg.chat as ApiChat | undefined;
      const maxId = firstArg.maxId as number | undefined;
      if (chat && maxId !== undefined) {
        const current = s.readStateByChatId[chat.id] || {};
        const nextReadState: ThreadReadState = {
          ...current,
          lastReadInboxMessageId: Math.max(current.lastReadInboxMessageId || 0, maxId),
          unreadCount: 0,
        };
        s.readStateByChatId[chat.id] = nextReadState;
        s.onUpdate?.({
          '@type': 'updateChat',
          id: chat.id,
          chat: {},
          readState: nextReadState,
        });
      }
      return undefined;
    }

    case 'markChatUnread': {
      const chat = firstArg.chat as ApiChat | undefined;
      const isUnread = Boolean(firstArg.isUnread);
      if (chat) {
        const current = s.readStateByChatId[chat.id] || {};
        const nextReadState: ThreadReadState = {
          ...current,
          hasUnreadMark: isUnread,
          unreadCount: isUnread ? current.unreadCount : 0,
        };
        s.readStateByChatId[chat.id] = nextReadState;
        s.onUpdate?.({
          '@type': 'updateChat',
          id: chat.id,
          chat: {},
          readState: nextReadState,
        });
      }
      return undefined;
    }

    case 'updateChatMutedState': {
      const chat = firstArg.chat as ApiChat | undefined;
      const mutedUntil = firstArg.mutedUntil as number | undefined;
      if (chat) {
        if (mutedUntil) {
          s.notifyExceptionById[chat.id] = {
            mutedUntil,
            hasSound: false,
            shouldShowPreviews: true,
          };
        } else {
          delete s.notifyExceptionById[chat.id];
        }
        s.onUpdate?.({
          '@type': 'updateChatNotifySettings',
          chatId: chat.id,
          settings: s.notifyExceptionById[chat.id] || { mutedUntil: 0, hasSound: true, shouldShowPreviews: true },
        });
      }
      return undefined;
    }

    case 'toggleChatArchived': {
      const chat = firstArg.chat as ApiChat | undefined;
      const folderId = firstArg.folderId as number | undefined;
      if (chat && s.chatsById[chat.id]) {
        s.chatsById[chat.id] = {
          ...s.chatsById[chat.id],
          folderId: folderId || undefined,
        };
        s.onUpdate?.({
          '@type': 'updateChat',
          id: chat.id,
          chat: { folderId: folderId || undefined },
        });
      }
      return undefined;
    }

    case 'toggleChatPinned': {
      const chat = firstArg.chat as ApiChat | undefined;
      const shouldBePinned = Boolean(firstArg.shouldBePinned);
      if (chat) {
        s.pinnedActiveIds = shouldBePinned
          ? [chat.id, ...s.pinnedActiveIds.filter((id) => id !== chat.id)]
          : s.pinnedActiveIds.filter((id) => id !== chat.id);
        s.onUpdate?.({
          '@type': 'updateChatPinned',
          id: chat.id,
          isPinned: shouldBePinned,
        });
      }
      return undefined;
    }

    case 'fetchAppConfig':
      return {
        hash: 0,
        limits: {},
      };

    case 'fetchConfig':
      return {
        expiresAt: Math.floor(Date.now() / 1000) + 24 * HOUR,
        defaultReaction: { type: 'emoji', emoticon: '👍' },
        gifSearchUsername: 'gif',
        maxGroupSize: 200000,
        autologinToken: undefined,
        isTestServer: false,
      };

    case 'fetchContactList':
      return {
        users: Object.values(s.usersById).filter((u) => !u.isSelf),
        chats: Object.values(s.chatsById).filter((c) => c.type === 'chatTypePrivate'),
        userStatusesById: { ...s.userStatusesById },
      };

    default:
      return undefined;
  }
}
