import { NavLink } from 'react-router';

import { NAV_ITEMS, SIDE_PANEL_ID } from '@/components/navigation/nav-items';
import { usePanelNavigation } from '@/components/navigation/use-panel-navigation';
import { PixelIcon } from '@/components/ui/pixel-icon/pixel-icon';
import { cx } from '@/utils/class-names';

import styles from './bottom-tab-bar.module.scss';

/** Thumb-reach navigation for phones. Hidden from medium screens up. */
export function BottomTabBar() {
  const { isDrawerOpen, isPressed, activate, showMap } = usePanelNavigation();

  return (
    <nav className={styles.tabBar} aria-label="Main">
      <ul className={styles.list}>
        {NAV_ITEMS.map((item) => (
          <li key={item.id} className={styles.cell}>
            {item.kind === 'route' ? (
              <NavLink
                to={item.to}
                end
                onClick={showMap}
                className={({ isActive }) =>
                  cx(styles.tab, isActive && !isDrawerOpen && styles.active)
                }
              >
                <PixelIcon name={item.icon} size={24} />
                <span>{item.label}</span>
              </NavLink>
            ) : (
              <button
                type="button"
                className={cx(styles.tab, isPressed(item.id) && styles.active)}
                aria-pressed={isPressed(item.id)}
                aria-controls={SIDE_PANEL_ID}
                onClick={() => {
                  activate(item.id);
                }}
              >
                <PixelIcon name={item.icon} size={24} />
                <span>{item.label}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
