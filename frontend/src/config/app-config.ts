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
     * Interface around the map: header with the Seoul clock, side panel, tab bar, map hint and
     * zoom controls. Hidden while the district map is being built, so the map fills the
     * screen; set to true to bring all of it back unchanged.
     */
    showChrome: false,
  },
} as const;
