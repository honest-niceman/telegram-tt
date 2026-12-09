import { useEffect } from '../lib/teact/teact';

import {
  addChatsCountCallback,
  addOrderedIdsCallback, addUnreadChatsByFolderIdCallback,
  addUnreadCountersCallback,
  getChatsCount,
  getOrderedIds, getUnreadChatsByFolderId,
  getUnreadCounters,
  getUnreadOrderedIds,
} from '../util/folderManager';
import useForceUpdate from './useForceUpdate';
import { useStateRef } from './useStateRef';

export function useFolderManagerForOrderedIds(folderId: number, isDisabled?: boolean) {
  const forceUpdate = useForceUpdate();
  const orderedIds = !isDisabled ? getOrderedIds(folderId) : undefined;
  const orderedIdsRef = useStateRef(orderedIds);

  useEffect(() => {
    if (isDisabled) return undefined;

    // An update that lands between render and this subscription would otherwise be lost
    if (getOrderedIds(folderId) !== orderedIdsRef.current) forceUpdate();

    return addOrderedIdsCallback(folderId, forceUpdate);
  }, [folderId, forceUpdate, isDisabled, orderedIdsRef]);

  return orderedIds;
}

export function useFolderManagerForUnreadCounters() {
  const forceUpdate = useForceUpdate();

  useEffect(() => addUnreadCountersCallback(forceUpdate), [forceUpdate]);

  return getUnreadCounters();
}

export function useFolderManagerForChatsCount() {
  const forceUpdate = useForceUpdate();

  useEffect(() => addChatsCountCallback(forceUpdate), [forceUpdate]);

  return getChatsCount();
}

export function useFolderManagerForUnreadChatsByFolder() {
  const forceUpdate = useForceUpdate();

  useEffect(() => addUnreadChatsByFolderIdCallback(forceUpdate), [forceUpdate]);

  return getUnreadChatsByFolderId();
}

export function useFolderManagerForUnreadOrderedIds(folderId: number, isDisabled?: boolean) {
  const forceUpdate = useForceUpdate();

  useEffect(() => (
    !isDisabled ? addUnreadChatsByFolderIdCallback(forceUpdate) : undefined
  ), [forceUpdate, isDisabled]);

  return !isDisabled ? getUnreadOrderedIds(folderId) : undefined;
}
