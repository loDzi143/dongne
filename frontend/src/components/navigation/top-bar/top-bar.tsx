import { Link, NavLink } from 'react-router';

import { NAV_ITEMS, SIDE_PANEL_ID } from '@/components/navigation/nav-items';
import { usePanelNavigation } from '@/components/navigation/use-panel-navigation';
import { PixelIcon } from '@/components/ui/pixel-icon/pixel-icon';
import { RoadSign } from '@/components/ui/road-sign/road-sign';
import { SeoulClock } from '@/components/ui/seoul-clock/seoul-clock';
import { appConfig } from '@/config/app-config';
import { cx } from '@/utils/class-names';

import styles from './top-bar.module.scss';

export function TopBar() {
  const { isToggle, isDrawerOpen, isPressed, activate, showMap } = usePanelNavigation();

  return (
    <header className={styles.topBar}>
      <Link to="/" className={styles.brand} aria-label={`${appConfig.name}, back to town`}>
        <RoadSign ko={appConfig.nameKo} en={appConfig.name} size="lg" />
      </Link>

      <nav className={styles.nav} aria-label="Main">
        <ul className={styles.list}>
          {NAV_ITEMS.map((item) => (
            <li key={item.id}>
              {item.kind === 'route' ? (
                <NavLink
                  to={item.to}
                  end
                  onClick={showMap}
                  className={({ isActive }) =>
                    cx(styles.item, isActive && !isDrawerOpen && styles.active)
                  }
                >
                  <PixelIcon name={item.icon} size={24} />
                  <span>{item.label}</span>
                </NavLink>
              ) : (
                <button
                  type="button"
                  className={cx(styles.item, isPressed(item.id) && styles.active)}
                  aria-pressed={isToggle ? isPressed(item.id) : undefined}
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

      <SeoulClock className={styles.clock} />
    </header>
  );
}
