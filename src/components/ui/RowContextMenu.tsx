import type { ElementRef } from '../../lib/teact/teact';
import { useRef } from '../../lib/teact/teact';

import type { Layout } from '../../hooks/useMenuPosition';
import type { IAnchorPosition } from '../../types';
import type { MenuItemContextAction } from './ListItem';

import renderText from '../common/helpers/renderText';

import useLastCallback from '../../hooks/useLastCallback';

import Menu from './Menu';
import MenuItem from './MenuItem';
import MenuSeparator from './MenuSeparator';
import NestedMenuItem from './NestedMenuItem';

export type RowContextMenuProps = {
  ref: ElementRef<HTMLDivElement>;
  actions?: MenuItemContextAction[];
  isOpen: boolean;
  anchor: IAnchorPosition | undefined;
  withPortal?: boolean;
  bubbleClassName?: string;
  getTriggerElement: () => HTMLElement | undefined | null;
  getRootElement: () => HTMLElement | undefined | null;
  getMenuElement: () => HTMLElement | undefined | null;
  getLayout: () => Layout;
  onClose: NoneToVoidFunction;
  onCloseAnimationEnd: NoneToVoidFunction;
};

const RowContextMenu = ({
  ref,
  actions,
  isOpen,
  anchor,
  withPortal,
  bubbleClassName,
  getTriggerElement,
  getRootElement,
  getMenuElement,
  getLayout,
  onClose,
  onCloseAnimationEnd,
}: RowContextMenuProps) => {
  const submenuCacheRef = useRef<Record<string, MenuItemContextAction[]>>({});

  const handleCloseAnimationEnd = useLastCallback(() => {
    submenuCacheRef.current = {};
    onCloseAnimationEnd();
  });

  if (!actions || anchor === undefined) return undefined;

  function renderAction(action: MenuItemContextAction) {
    if ('isSeparator' in action) {
      return <MenuSeparator key={action.key || 'separator'} />;
    }

    if (action.submenu) {
      let submenuActions: MenuItemContextAction[];
      if (typeof action.submenu === 'function') {
        if (isOpen) {
          submenuActions = action.submenu();
          submenuCacheRef.current[action.title] = submenuActions;
        } else {
          submenuActions = submenuCacheRef.current[action.title] || [];
        }
      } else {
        submenuActions = action.submenu;
      }

      return (
        <NestedMenuItem
          key={action.title}
          icon={action.icon}
          destructive={action.destructive}
          submenu={submenuActions.map(renderAction)}
        >
          <span className="list-item-ellipsis">
            {renderText(action.title)}
          </span>
        </NestedMenuItem>
      );
    }

    return (
      <MenuItem
        key={action.title}
        icon={action.icon}
        destructive={action.destructive}
        disabled={!action.handler}
        onClick={action.handler}
      >
        <span className="list-item-ellipsis">
          {renderText(action.title)}
        </span>
        {action.hint && (
          <span className="menu-item-hint">
            {action.hint}
          </span>
        )}
      </MenuItem>
    );
  }

  return (
    <Menu
      ref={ref}
      isOpen={isOpen}
      anchor={anchor}
      getTriggerElement={getTriggerElement}
      getRootElement={getRootElement}
      getMenuElement={getMenuElement}
      getLayout={getLayout}
      className="ListItem-context-menu with-menu-transitions"
      autoClose
      onClose={onClose}
      onCloseAnimationEnd={handleCloseAnimationEnd}
      withPortal={withPortal}
      bubbleClassName={bubbleClassName}
    >
      {actions.map(renderAction)}
    </Menu>
  );
};

export default RowContextMenu;
