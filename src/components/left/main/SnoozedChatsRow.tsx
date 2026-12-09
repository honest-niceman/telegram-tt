import { memo, useMemo, useRef } from '../../../lib/teact/teact';
import { getGlobal } from '../../../global';

import type { CustomPeer } from '../../../types';

import { ANIMATION_LEVEL_MIN, SNOOZED_FOLDER_ID } from '../../../config';
import { getChatTitle } from '../../../global/helpers';
import { selectChat } from '../../../global/selectors';
import { selectAnimationLevel } from '../../../global/selectors/sharedState';
import buildClassName from '../../../util/buildClassName';
import buildStyle from '../../../util/buildStyle';
import { waitForTransitionEnd } from '../../../util/cssAnimationEndListeners';
import { formatIntegerCompact } from '../../../util/text/textFormat';
import renderText from '../../common/helpers/renderText';
import { ChatAnimationTypes } from './hooks';

import useSelector from '../../../hooks/data/useSelector';
import { useFolderManagerForOrderedIds } from '../../../hooks/useFolderManager';
import useLang from '../../../hooks/useLang';
import useSyncEffect from '../../../hooks/useSyncEffect';

import Avatar from '../../common/Avatar';
import Badge from '../../ui/Badge';
import ListItem from '../../ui/ListItem';

import styles from './Archive.module.scss';

type OwnProps = {
  offsetTop?: number;
  animationType: ChatAnimationTypes;
  onClick?: NoneToVoidFunction;
};

const PREVIEW_SLICE = 5;
const SNOOZED_CUSTOM_PEER: CustomPeer = {
  isCustomPeer: true,
  title: 'Snoozed Chats',
  avatarIcon: 'clock-filled',
  customPeerAvatarColor: 'var(--color-primary)',
};

const ANIMATION_RESET_DELAY = 200;

const SnoozedChatsRow = ({
  offsetTop,
  animationType,
  onClick,
}: OwnProps) => {
  const ref = useRef<HTMLDivElement>();

  const animationLevel = useSelector(selectAnimationLevel);
  const shouldAnimateRef = useRef(animationLevel !== ANIMATION_LEVEL_MIN);
  const lang = useLang();

  useSyncEffect(() => {
    if (animationLevel === ANIMATION_LEVEL_MIN) {
      shouldAnimateRef.current = false;
      return undefined;
    }

    if (animationType !== ChatAnimationTypes.None) {
      shouldAnimateRef.current = true;
      return undefined;
    }

    const timeout = setTimeout(() => {
      shouldAnimateRef.current = false;
    }, ANIMATION_RESET_DELAY);

    const element = ref.current;
    if (element) {
      waitForTransitionEnd(element, () => {
        shouldAnimateRef.current = false;
      }, 'transform');
    }

    return () => clearTimeout(timeout);
  }, [animationType, animationLevel]);

  const orderedChatIds = useFolderManagerForOrderedIds(SNOOZED_FOLDER_ID);
  const snoozedCount = orderedChatIds?.length || 0;

  const previewItems = useMemo(() => {
    if (!orderedChatIds?.length) return undefined;

    const global = getGlobal();

    return orderedChatIds.slice(0, PREVIEW_SLICE).map((chatId, i, arr) => {
      const isLast = i === arr.length - 1;
      const chat = selectChat(global, chatId);
      if (!chat) {
        return undefined;
      }

      const title = getChatTitle(lang, chat);

      return (
        <>
          <span className={styles.chat}>
            {renderText(title)}
          </span>
          {isLast ? '' : ', '}
        </>
      );
    });
  }, [orderedChatIds, lang]);

  return (
    <ListItem
      ref={ref}
      onClick={onClick}
      onFileHoverOpen={onClick}
      testId="snoozed-chats-row"
      className={buildClassName(
        styles.root,
        !shouldAnimateRef.current && styles.noAnimation,
        'chat-item-clickable',
        'chat-item-snoozed',
      )}
      style={buildStyle(Boolean(offsetTop) && `transform: translateY(${offsetTop}px)`)}
      buttonClassName={styles.button}
    >
      <div className={buildClassName('status', styles.avatarWrapper)}>
        <Avatar peer={SNOOZED_CUSTOM_PEER} />
      </div>
      <div className={buildClassName(styles.info, 'info')}>
        <div className="info-row">
          <div className={buildClassName('title', styles.title)}>
            <h3 dir="auto" className={buildClassName(styles.name, 'fullName')}>
              {lang('SnoozedChats')}
            </h3>
          </div>
        </div>
        <div className="subtitle">
          <div className={buildClassName('status', styles.chatsPreview)}>
            {previewItems}
          </div>
          <Badge
            className={styles.unreadCount}
            text={snoozedCount ? formatIntegerCompact(lang, snoozedCount) : undefined}
          />
        </div>
      </div>
    </ListItem>
  );
};

export default memo(SnoozedChatsRow);
