import { CircleUserRound, MapPin, UsersRound } from 'lucide-react';
import { useCallback, useMemo, useRef } from 'react';

import { AppShell } from '@/components/layout/app-shell/app-shell';
import type { PanelSection } from '@/components/layout/side-panel/panel-section';
import { SidePanel } from '@/components/layout/side-panel/side-panel';
import { appConfig } from '@/config/app-config';
import { mediaQueries } from '@/config/breakpoints';
import { CharactersPanel } from '@/features/characters/components/characters-panel/characters-panel';
import type { Character } from '@/features/characters/types/character-types';
import { getCharacters } from '@/features/characters/utils/get-characters';
import { GameViewport } from '@/features/game/components/game-viewport/game-viewport';
import type { GameEngine } from '@/features/game/engine/game-engine';
import { useGameStore } from '@/features/game/stores/game-store';
import { NPC_DEFINITIONS } from '@/features/game/world/ambient/npcs/npc-definitions';
import { INTERIOR_NPC_DEFINITIONS } from '@/features/game/world/locations/location-registry';
import { PlacesList } from '@/features/locations/components/places-list/places-list';
import { PLACES } from '@/features/locations/data/places';
import type { Place } from '@/features/locations/types/location-types';
import { ProfilePlaceholder } from '@/features/profile/components/profile-placeholder/profile-placeholder';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useI18n } from '@/i18n/use-i18n';
import { useUiStore } from '@/stores/ui-store';

/** The residents walking around the district plus interior shopkeepers (e.g. cafe barista). */
const CHARACTERS = getCharacters([...NPC_DEFINITIONS, ...INTERIOR_NPC_DEFINITIONS]);

export function HomeRoute() {
  const { showChrome } = appConfig.layout;
  const { t } = useI18n();
  const engineRef = useRef<GameEngine | null>(null);
  const location = useGameStore((state) => state.location);
  const isTransitioning = useGameStore((state) => state.isTransitioning);
  const isCompact = useMediaQuery(mediaQueries.compact);
  const isWide = useMediaQuery(mediaQueries.wide);

  const handleEngineChange = useCallback((engine: GameEngine | null) => {
    engineRef.current = engine;
  }, []);

  const dismissOverlayPanel = useCallback(() => {
    const ui = useUiStore.getState();
    if (isCompact) {
      ui.closeSheet();
    } else if (!isWide && ui.isPanelExpanded) {
      ui.togglePanel();
    }
  }, [isCompact, isWide]);

  const handleEnterPlace = useCallback(
    (place: Place) => {
      const started = engineRef.current?.enterPlace(place.id) ?? false;
      if (started) dismissOverlayPanel();
    },
    [dismissOverlayPanel],
  );

  const handleExitLocation = useCallback(() => {
    const started = engineRef.current?.exitInterior() ?? false;
    if (started) dismissOverlayPanel();
  }, [dismissOverlayPanel]);

  const handleTalk = useCallback(
    (character: Character) => {
      const started = engineRef.current?.beginDialogue(character.id) ?? false;
      if (started) dismissOverlayPanel();
    },
    [dismissOverlayPanel],
  );

  const sections = useMemo<readonly PanelSection[]>(
    () => [
      {
        id: 'places',
        label: t.places.title,
        titleKo: '장소',
        icon: MapPin,
        subtitle: t.places.subtitle(PLACES.length, t.district),
        content: (
          <PlacesList
            places={PLACES}
            currentLocation={location}
            isTransitioning={isTransitioning}
            onEnter={handleEnterPlace}
            onExit={handleExitLocation}
          />
        ),
      },
      {
        id: 'characters',
        label: t.characters.title,
        titleKo: '이웃',
        icon: UsersRound,
        subtitle: t.characters.subtitle(CHARACTERS.length, t.district),
        content: <CharactersPanel characters={CHARACTERS} onTalk={handleTalk} />,
      },
      {
        id: 'profile',
        label: t.profile.title,
        titleKo: '프로필',
        icon: CircleUserRound,
        content: <ProfilePlaceholder />,
      },
    ],
    [t, location, isTransitioning, handleEnterPlace, handleExitLocation, handleTalk],
  );

  return (
    <AppShell chrome={showChrome} panel={<SidePanel sections={sections} />}>
      {/* The map is always shown bare: the panel above is the interface around it. */}
      <GameViewport chrome={false} onEngineChange={handleEngineChange} />
    </AppShell>
  );
}
