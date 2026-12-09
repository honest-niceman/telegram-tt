import { memo, useEffect, useRef } from '../../lib/teact/teact';
import { getActions, withGlobal } from '../../global';

import type { FolderEditDispatch } from '../../hooks/reducers/useFoldersReducer';

import { selectWakeOnNewMessages } from '../../global/selectors';
import buildClassName from '../../util/buildClassName';

import useForumPanelRender from '../../hooks/useForumPanelRender';
import useHistoryBack from '../../hooks/useHistoryBack';
import useLang from '../../hooks/useLang';
import useLastCallback from '../../hooks/useLastCallback';
import useScrolledState from '../../hooks/useScrolledState';
import useShowTransitionDeprecated from '../../hooks/useShowTransitionDeprecated';
import useLeftHeaderButtonRtlForumTransition from './main/hooks/useLeftHeaderButtonRtlForumTransition';

import Button from '../ui/Button';
import ListItem from '../ui/ListItem';
import Switcher from '../ui/Switcher';
import ChatList from './main/ChatList';
import ForumPanel from './main/forum/ForumPanel';

import './SnoozedChats.scss';

export type OwnProps = {
  isActive: boolean;
  isForumPanelOpen?: boolean;
  onReset: () => void;
  onTopicSearch: NoneToVoidFunction;
  foldersDispatch: FolderEditDispatch;
};

type StateProps = {
  wakeOnNewMessages: boolean;
};

const SnoozedChats = ({
  isActive,
  isForumPanelOpen,
  wakeOnNewMessages,
  onReset,
  onTopicSearch,
  foldersDispatch,
}: OwnProps & StateProps) => {
  const { setSnoozeWakeOnNewMessages } = getActions();
  const containerRef = useRef<HTMLDivElement>();
  const lang = useLang();
  const { isAtBeginning, handleScroll, updateScrollState } = useScrolledState();
  const isScrolled = !isAtBeginning;

  useHistoryBack({
    isActive,
    onBack: onReset,
  });

  const handleRowClick = useLastCallback(() => {
    setSnoozeWakeOnNewMessages({ value: !wakeOnNewMessages });
  });

  const {
    shouldDisableDropdownMenuTransitionRef,
    handleDropdownMenuTransitionEnd,
  } = useLeftHeaderButtonRtlForumTransition(isForumPanelOpen);

  const {
    shouldRender: shouldRenderTitle,
    transitionClassNames: titleClassNames,
  } = useShowTransitionDeprecated(!isForumPanelOpen, undefined, undefined, false);

  const {
    shouldRenderForumPanel,
    handleForumPanelAnimationEnd,
    handleForumPanelAnimationStart,
    isAnimationStarted,
  } = useForumPanelRender(isForumPanelOpen);
  const isForumPanelVisible = isForumPanelOpen && isAnimationStarted;

  useEffect(() => {
    if (!isActive) return;

    const chatList = containerRef.current?.querySelector<HTMLElement>('.chat-list') ?? undefined;
    updateScrollState(chatList);
  }, [isActive, updateScrollState]);

  return (
    <div ref={containerRef} className="SnoozedChats">
      <div
        className={buildClassName(
          'left-header',
          isScrolled && 'left-header-shadow',
        )}
      >
        {lang.isRtl && <div className="DropdownMenuFiller" />}
        <Button
          round
          size="smaller"
          color="translucent"
          onClick={onReset}
          onFileHoverOpen={onReset}
          ariaLabel={lang('AriaBackToChatList')}
          className={buildClassName(
            lang.isRtl && 'rtl',
            isForumPanelVisible && lang.isRtl && 'right-aligned',
            shouldDisableDropdownMenuTransitionRef.current && lang.isRtl && 'disable-transition',
          )}
          onTransitionEnd={handleDropdownMenuTransitionEnd}
          iconName="arrow-left"
        />
        {shouldRenderTitle && <h3 className={titleClassNames}>{lang('SnoozedChats')}</h3>}
      </div>
      <div className="snooze-wake-setting">
        <ListItem
          className="snooze-wake-row"
          ripple
          narrow
          hasKeyboardActivation
          role="switch"
          ariaChecked={wakeOnNewMessages}
          onClick={handleRowClick}
          rightElement={(
            <span className="snooze-wake-switcher" aria-hidden="true">
              <Switcher
                id="snooze-wake-on-new-messages"
                label={lang('SnoozeWakeOnNewMessages')}
                checked={wakeOnNewMessages}
                inactive
              />
            </span>
          )}
        >
          <span className="snooze-wake-label">{lang('SnoozeWakeOnNewMessages')}</span>
        </ListItem>
        <p className="snooze-wake-hint">
          {lang('SnoozeWakeOnNewMessagesHint')}
        </p>
      </div>
      <div className="chat-list-wrapper">
        <ChatList
          folderType="snoozed"
          isActive={isActive}
          isForumPanelOpen={isForumPanelVisible}
          isMainList
          foldersDispatch={foldersDispatch}
          onScroll={handleScroll}
        />
      </div>
      {shouldRenderForumPanel && (
        <ForumPanel
          isOpen={isForumPanelOpen}
          onTopicSearch={onTopicSearch}
          onOpenAnimationStart={handleForumPanelAnimationStart}
          onCloseAnimationEnd={handleForumPanelAnimationEnd}
        />
      )}
    </div>
  );
};

export default memo(withGlobal<OwnProps>(
  (global): Complete<StateProps> => ({
    wakeOnNewMessages: selectWakeOnNewMessages(global),
  }),
)(SnoozedChats));
