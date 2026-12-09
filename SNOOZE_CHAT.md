# Snooze Chat for Telegram Web A

Base: `Ajaxy/telegram-tt` `96f6294763b298709e38d83ddd02874a89fff730` (`v13.0.5`)  
Proposed server contract: [docs/SNOOZE_PROTOCOL.md](docs/SNOOZE_PROTOCOL.md)

Snooze hides a chat from the chat list, folders and unread counters until a chosen time. Messages stay unread, no read receipt is sent, and the chat's Mute and Archive settings are left as they were.

## What the user gets

- **Context menu entry.** Right-click a chat in the list (long-press on touch) → **Snooze**, next to **Mute**. A submenu offers **In 1 hour**, **In 3 hours**, **Tomorrow morning** (09:00), **Next week** (Monday 09:00), each with the time it resolves to on the right, and **Pick date & time…**, which opens the existing `CalendarModal` with a time picker. Saved Messages and Service Notifications cannot be snoozed.
- **Hiding without reading.** A snoozed chat leaves **All Chats**, **Archived Chats** and every custom folder, and is no longer counted in the unread badges of folder tabs, the app badge and the page title. A chat that is open stays open. A toast, "Chat snoozed until …", offers **Undo**, which restores the previous state.
- **Snoozed Chats.** While at least one chat is snoozed, a **Snoozed Chats** row sits at the top of **All Chats**, below **Archived Chats**, with the chat names and their number. It opens a screen that lists snoozed chats by wake time, soonest first, each with a clock and its wake time. The context menu there has **Unsnooze** and **Change snooze time**.
- **Wake on New Messages.** A switch at the top of the Snoozed Chats screen, on by default. It is the only thing that decides what an incoming message does; muted chats get no special treatment.
  - **On:** any incoming message returns a snoozed chat to its lists at once. Notifications then follow the chat's usual rules. Messages the user sends do not wake the chat, including those sent in a group on behalf of a channel.
  - **Off:** snoozed chats stay hidden until their time, and the client does not notify about their messages.
- **Waking by timer.** At the set time the chat returns to its lists and moves to the top, below pinned chats. It carries a clock mark until it is opened. A toast says "{chat} is back from snooze" with **Open**; chats that wake together share one toast. If no tab is focused, the client also tries a system notification, where the browser allows it and web notifications are on. Overdue chats wake on startup and when a tab regains focus.

## Local stand-in

There is no server support, so snooze is local to the browser profile:

- State lives in `GlobalState` as `snoozedChats: { byChatId, wokeAtByChatId, wakeOnNewMessages }` and is persisted to IndexedDB through `src/global/cache.ts`, per account slot. Caches written before the feature are migrated.
- The master tab keeps one `setTimeout` for the nearest wake time in `src/global/intervals.ts`, clamped to the 32-bit limit and re-armed. It also checks for overdue chats on startup, on `focus` and `visibilitychange`, and when a secondary tab becomes focused.
- Deleting or leaving a chat drops its snooze.

## Connecting the server

[docs/SNOOZE_PROTOCOL.md](docs/SNOOZE_PROTOCOL.md) proposes the schema. On the client, two pieces already exist:

- `ApiUpdateDialogSnooze` and its handler in `src/global/actions/apiUpdaters/chats.ts`. A server wake by timer goes through `wakeSnoozedChatsByTimer`, the same path as the local timer.
- Comments in `src/global/actions/ui/snooze.ts` mark where `snoozeChat`, `unsnoozeChat` and `setSnoozeWakeOnNewMessages` would call the server.

The rest is still to be written: the schema entries and GramJS methods, the mapping of `UpdateDialogSnooze` and `Dialog.snooze_until` to client types, the initial fetch of snoozed chats and settings, handling of failed requests, and removal of the local timer and of the local wake on incoming messages once the server sends those updates.

## Known limits

- An **Undo** toast left open in one tab undoes a newer snooze of the same chat made in another tab when both use the same wake time.
- With **Wake on New Messages** off, a push that the service worker shows on its own is not suppressed: when no client is running, or when a background tab does not handle the push itself. That needs the server.
- The user's own channel post arriving from another device is not told apart from other posts and wakes the channel when **Wake on New Messages** is on.
- Where `new Notification()` is not allowed, the wake notification falls back to `ServiceWorkerRegistration.showNotification()`. Clicking it does not open the chat: `src/serviceWorker/pushNotification.ts` has no route for it.

## Running the demo

No API keys or account are needed:

```bash
npm run dev:mocked
```

This starts Vite with `APP_MOCKED_CLIENT=1` on `http://localhost:1234`. A mock API layer, `src/dev/mockApi.ts`, serves nine sample chats: unread, muted and archived ones, plus an **Unread** folder. To deliver an incoming message to one of them from DevTools:

```js
window.__snoozeDemo.receiveMessage('104', 'Can you review this before lunch?');
```

Production builds ignore `APP_MOCKED_CLIENT` and emit neither `src/dev/mockApi.ts` nor its sample data.

## Structure

### New files

| File | Purpose |
|---|---|
| `src/util/snooze.ts` | Preset times, selection of due chats, wake delay, the rule for waking on an incoming message, wake time formatting. |
| `src/util/snooze.test.ts` | 16 tests: presets across midnight, weekdays and year end, due chats, delay clamping, the incoming-message rule. |
| `src/global/selectors/snooze.ts` | Selectors for snooze time, snoozed status, wake mark, the setting, the number of snoozed chats. |
| `src/global/reducers/snooze.ts` | Reducers: `setChatSnooze`, `clearChatSnooze`, `clearChatWokeAt`, `updateWakeOnNewMessages`. |
| `src/global/actions/ui/snooze.ts` | Actions: snooze with the Undo toast, unsnooze, the setting, waking by timer. |
| `src/global/actions/ui/snooze.test.ts` | 16 tests: Undo against a changed snooze, toast replacement, one toast per batch, cleanup on delete and leave, the server update, notification when no tab is focused. |
| `src/components/left/main/SnoozedChatsRow.tsx` | The row at the top of All Chats. |
| `src/components/left/SnoozedChats.tsx`, `.async.tsx`, `.scss` | The Snoozed Chats screen with the setting and the list. |
| `docs/SNOOZE_PROTOCOL.md` | The proposed server contract. |
| `SNOOZE_CHAT.md` | This overview. |
| `src/dev/mockApi.ts` | Mock API data and the `window.__snoozeDemo` helper for the demo. |

### Modified upstream files

- **State, persistence, timers:** `src/config.ts` (`SNOOZED_FOLDER_ID`), `src/types/index.ts` (`LeftColumnContent.Snoozed`), `src/api/types/updates.ts` (`ApiUpdateDialogSnooze`), `src/global/types/globalState.ts`, `src/global/types/actions.ts`, `src/global/initialState.ts`, `src/global/cache.ts`, `src/global/intervals.ts`, `src/global/actions/all.ts`, `src/global/reducers/chats.ts` (drops the snooze on delete and leave), `src/global/reducers/index.ts`, `src/global/selectors/index.ts`.
- **Lists, waking, notifications:** `src/util/folderManager.ts` (snoozed chats go only to `SNOOZED_FOLDER_ID` and are left out of unread counters; a woken chat is ordered by its wake time), `src/hooks/useFolderManager.ts` (optional disabling for `useFolderManagerForOrderedIds`; it also re-reads the list when subscribing, because an update that landed between the first render and the subscription was lost, which left the list on its loading state with fast mock responses), `src/global/actions/apiUpdaters/chats.ts` (wake on an incoming message, `updateDialogSnooze`), `src/global/actions/ui/chats.ts` and `src/global/actions/api/chats.ts` (clear the wake mark when the chat or its forum panel opens), `src/util/notifications.tsx` (no notifications for snoozed chats, the wake notification), `src/components/left/main/ChatFolders.tsx` and `src/components/left/main/hooks/useCommunityMembers.ts` (leave snoozed chats out).
- **Menus, rows, toasts, navigation:** `src/components/ui/ListItem.tsx` (opt-in keyboard activation and switch ARIA props), `src/components/ui/RowContextMenu.tsx` (submenus built on open and kept through the closing animation), `src/components/ui/MenuItem.scss`, `src/components/ui/Notification.scss`, `src/hooks/useChatContextActions.ts`, `src/components/common/LastMessageMeta.tsx` and `.scss`, `src/components/left/main/Chat.tsx`, `src/components/left/main/ChatList.tsx`, `src/components/left/main/EmptyFolder.tsx`, `src/components/left/main/hooks/useChatAnimationType.ts`, `src/components/left/LeftColumn.tsx`, `src/bundles/extra.ts`.
- **Localization and tooling:** `src/assets/localization/fallback.strings`, `src/types/language.d.ts`, `vitest.config.ts` (loads `tests/init.ts` only if it exists), `vite.config.ts`, `package.json`, `src/@types/global.d.ts`, `src/api/gramjs/worker/connector.ts` (loads the mock API lazily in the demo).

## Checked

- `npm run check` and `npm run check:tests` pass. `npm test -- src/util/snooze.test.ts src/global/actions/ui/snooze.test.ts`: 32 of 32.
- A production build with `APP_MOCKED_CLIENT=1` is identical to one without it. JS bundles contain no mock code. The source map still carries the text of the dev-only branch in `src/api/gramjs/worker/connector.ts`.
- In Chromium, driven by Playwright against `npm run dev:mocked`, in fresh profiles, with the clock moved by `page.clock`:
  - first load shows the chat list, 10 runs of 10;
  - presets and their resolved times, the custom date with a time that has become past, the closing animation of the submenu;
  - a snoozed chat leaves All Chats and the Unread folder, the tab badges drop, an open chat stays open;
  - Undo after a preset and after a custom date, one toast when chats are snoozed in a row; a new time confirmed just before the old one runs out is kept;
  - the Snoozed Chats row, including next to a minimized Archive; the screen's order, **Change snooze time**, **Unsnooze**, the empty state;
  - the switch by mouse and by keyboard (`Tab`, `Enter`, `Space`);
  - Wake on New Messages on and off, for muted and unmuted chats, for the user's own message and for one sent in a group on behalf of a channel;
  - waking by timer: position below pinned chats, the clock mark and its removal on open, the toast, one toast for two chats; an archived chat returns to the Archive;
  - state and the setting survive a reload; overdue chats wake on load;
  - two tabs: state syncs both ways, an overdue chat wakes when either tab is focused, the toast appears only in the focused tab;
  - light and dark themes, a 400 px wide layout.

Not checked: a live Telegram server, long-press on a touch device, the system notification on a real device and its click, the Tauri desktop build, the rendered favicon and page title, a list with thousands of chats.
