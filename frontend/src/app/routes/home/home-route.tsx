import { CircleUserRound, MapPin, UsersRound } from 'lucide-react';
import { useMemo } from 'react';

import { AppShell } from '@/components/layout/app-shell/app-shell';
import type { PanelSection } from '@/components/layout/side-panel/panel-section';
import { SidePanel } from '@/components/layout/side-panel/side-panel';
import { appConfig } from '@/config/app-config';
import { CharactersList } from '@/features/characters/components/characters-list/characters-list';
import { getCharacters } from '@/features/characters/utils/get-characters';
import { GameViewport } from '@/features/game/components/game-viewport/game-viewport';
import { NPC_DEFINITIONS } from '@/features/game/world/ambient/npcs/npc-definitions';
import { PlacesList } from '@/features/locations/components/places-list/places-list';
import { PLACES } from '@/features/locations/data/places';
import { ProfilePlaceholder } from '@/features/profile/components/profile-placeholder/profile-placeholder';
import { useI18n } from '@/i18n/use-i18n';

/** The residents walking around the map, with their names and stories. */
const CHARACTERS = getCharacters(NPC_DEFINITIONS);

export function HomeRoute() {
  const { showChrome } = appConfig.layout;
  const { t } = useI18n();

  const sections = useMemo<readonly PanelSection[]>(
    () => [
      {
        id: 'places',
        label: t.places.title,
        titleKo: '장소',
        icon: MapPin,
        subtitle: t.places.subtitle(PLACES.length, t.district),
        content: <PlacesList places={PLACES} />,
      },
      {
        id: 'characters',
        label: t.characters.title,
        titleKo: '이웃',
        icon: UsersRound,
        subtitle: t.characters.subtitle(CHARACTERS.length, t.district),
        content: <CharactersList characters={CHARACTERS} />,
      },
      {
        id: 'profile',
        label: t.profile.title,
        titleKo: '프로필',
        icon: CircleUserRound,
        content: <ProfilePlaceholder />,
      },
    ],
    [t],
  );

  return (
    <AppShell chrome={showChrome} panel={<SidePanel sections={sections} />}>
      {/* The map is always shown bare: the panel above is the interface around it. */}
      <GameViewport chrome={false} />
    </AppShell>
  );
}
