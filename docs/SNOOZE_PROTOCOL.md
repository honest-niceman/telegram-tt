# Snooze Chat — Proposed Client/Server Contract

This is a proposal. Nothing in it exists on the server today, and the Web A implementation does not call any of it: snooze state lives in the client (see "Local stand-in" in [SNOOZE_CHAT.md](../SNOOZE_CHAT.md)). The document describes the smallest schema extension that would make snooze sync across devices, and states which parts of the client are already shaped for it.

## What snooze means

- A dialog is snoozed while it has a `snooze_until` in the future. A snoozed dialog is hidden from the main list, the Archive and every folder, is not counted in their unread badges, and is listed under **Snoozed Chats**, ordered by `snooze_until` ascending.
- Snoozing never changes `read_inbox_max_id`, `notify_settings` or `folder_id`. The dialog returns exactly as muted, archived and unread as it was.
- A snooze ends in one of three ways:
  - **Timer:** `snooze_until` is reached. The dialog returns and is surfaced to the user (see "Waking").
  - **Incoming message:** unless the account has `keep_snoozed_on_message` set, any incoming message ends the snooze, for muted and unmuted dialogs alike. Messages sent by the account itself, including on behalf of a channel, do not.
  - **Manual:** the user unsnoozes. The dialog returns to its chronological position and is not surfaced.
- All timestamps are Unix time in seconds.

## Why existing methods are not enough

Emulating snooze with `account.updateNotifySettings(mute_until)` plus `folders.editPeerFolders(folder_id = 1)` fails in these ways:

1. The server does nothing when `mute_until` expires, so a dialog that received no messages never comes back.
2. The real mute setting is overwritten. To restore it, a client would have to save the previous value itself.
3. Other devices show the dialog as archived, and it still appears in folders that do not exclude archived chats.
4. Whether an archived dialog pops back on a new message depends on `keep_archived_unmuted` and the mute state, not on a snooze preference.

## Proposed schema

One declaration per line, as in `api.tl`. Constructor ids are omitted: they follow from the final declarations. Add the agreed ids to each line before running `npm run gramjs:tl`: for a declaration with arguments, `parseTl` in `src/lib/gramjs/tl/generationHelpers.ts` does not derive the standard id.

```tl
// Dialog gains an optional field. The line below is the current dialog#fc89f7f3 plus snooze_until on bit 7,
// the first free bit. It is a new constructor and ships with a new layer.
dialog flags:# pinned:flags.2?true unread_mark:flags.3?true view_forum_as_messages:flags.6?true peer:Peer top_message:int read_inbox_max_id:int read_outbox_max_id:int unread_count:int unread_mentions_count:int unread_reactions_count:int unread_poll_votes_count:int notify_settings:PeerNotifySettings pts:flags.0?int draft:flags.1?DraftMessage folder_id:flags.4?int ttl_period:flags.5?int snooze_until:flags.7?int = Dialog;

// Account-wide preference. The flag is inverted so that an empty object is the default: wake on incoming messages.
snoozeSettings flags:# keep_snoozed_on_message:flags.0?true = SnoozeSettings;

// Sent to every session when a dialog's snooze is set, changed or ended.
updateDialogSnooze flags:# woke_by_timer:flags.1?true peer:DialogPeer until_date:flags.0?int = Update;

---functions---

// Sets or changes the snooze; without until_date, ends it.
messages.snoozeDialog flags:# peer:InputDialogPeer until_date:flags.0?int = Bool;

// All snoozed dialogs in one response, as messages.getPinnedDialogs does for pinned ones.
messages.getSnoozedDialogs = messages.PeerDialogs;

account.getSnoozeSettings = SnoozeSettings;
account.updateSnoozeSettings flags:# keep_snoozed_on_message:flags.0?true = Bool;
```

### `updateDialogSnooze`

| `until_date` | `woke_by_timer` | Meaning |
|---|---|---|
| present, in the future | absent | The dialog is snoozed until `until_date`. |
| absent | absent | The snooze ended manually or because of an incoming message. |
| absent | set | The snooze ended because `snooze_until` was reached. |

`woke_by_timer` together with `until_date` is invalid. The update carries state, so applying it twice must have no further effect: a client ignores `woke_by_timer` for a dialog it does not hold as snoozed.

### Number of snoozed dialogs

`messages.getSnoozedDialogs` is not paginated, which requires a server-side limit on snoozed dialogs, as with pinned ones. The limit and the error returned by `messages.snoozeDialog` when it is exceeded are for the server to define. The client sorts the result itself, so the order of the response does not matter.

### Layers

A session on an older layer keeps receiving the current `dialog` constructor without `snooze_until` and sees a snoozed dialog as a regular one.

## Server responsibilities

- End the snooze at `snooze_until` and send `updateDialogSnooze` with `woke_by_timer`, including through `updates.getDifference` for sessions that were offline.
- End the snooze on an incoming message unless `keep_snoozed_on_message` is set.
- While a dialog is snoozed and `keep_snoozed_on_message` is set, do not send pushes for it and do not count it in push badges. A client cannot do this for pushes that its service worker shows on its own.
- Optionally send a push when a snooze ends by timer.

## Waking, as implemented in the client

When a snooze ends by timer, the dialog moves to the top of the list below pinned chats and carries a clock mark until it is opened. The user sees a toast: "{chat} is back from snooze" with **Open**, or one summary toast when the local timer wakes several dialogs at once. If no tab is focused, the client also tries a system notification, where the browser allows it and web notifications are on.

The same code path serves the local timer and an incoming `updateDialogSnooze` with `woke_by_timer`.

## What the client has in place

- `ApiUpdateDialogSnooze` in `src/api/types/updates.ts` and its handler in `src/global/actions/apiUpdaters/chats.ts` cover the three states of the table above.
- `src/global/actions/ui/snooze.ts` marks the three points where `snoozeChat`, `unsnoozeChat` and `setSnoozeWakeOnNewMessages` would call the server.

Still to be written once the schema exists: the GramJS methods, the mapping of `UpdateDialogSnooze` and `Dialog.snooze_until` to client types, the initial fetch of snoozed dialogs and settings, handling of failed requests, and removal of the local timer and of the local wake on incoming messages in favor of server updates.
