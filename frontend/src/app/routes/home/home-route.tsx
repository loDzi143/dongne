import { AppShell } from '@/components/layout/app-shell/app-shell';
import { SidePanel, type SidePanelSection } from '@/components/layout/side-panel/side-panel';
import { appConfig } from '@/config/app-config';
import { NeighborsList } from '@/features/characters/components/neighbors-list/neighbors-list';
import { GameViewport } from '@/features/game/components/game-viewport/game-viewport';
import { LocationCard } from '@/features/locations/components/location-card/location-card';
import type { LocationSummary } from '@/features/locations/types/location-types';

const HOME_DISTRICT: LocationSummary = {
  id: 'home-district',
  nameKo: appConfig.district.nameKo,
  nameEn: appConfig.district.nameEn,
  description:
    'Your neighbourhood is still an empty lot. Cafés, shops and homes will be built here, and each one will have someone to talk to.',
};

const SECTIONS: readonly SidePanelSection[] = [
  {
    id: 'place',
    label: 'Place',
    icon: 'place',
    content: <LocationCard location={HOME_DISTRICT} />,
  },
  {
    id: 'neighbors',
    label: 'Neighbors',
    icon: 'neighbors',
    content: <NeighborsList neighbors={[]} />,
  },
];

export function HomeRoute() {
  return (
    <AppShell panel={<SidePanel sections={SECTIONS} />}>
      <GameViewport />
    </AppShell>
  );
}
