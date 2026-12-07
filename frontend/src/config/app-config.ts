/** Static product configuration shared across features. */
export const appConfig = {
  name: 'Dongne',
  nameKo: '동네',
  /** The invented neighbourhood the player lives in. */
  district: {
    nameKo: '도토리동',
    nameEn: 'Dotori-dong',
  },
  layout: {
    /**
     * Interface around the map: the side panel (places, neighbours, profile) on wider screens,
     * the dock and bottom sheet on phones. Set to false to show only the map, edge to edge.
     */
    showChrome: true,
  },
} as const;
