/** English interface texts. The Russian file must provide the same keys (see `Messages`). */
export const en = {
  district: 'Dotori-dong',
  comingSoon: 'Coming soon',
  language: 'Language',
  theme: 'Theme',
  themeLight: 'Light',
  themeDark: 'Dark',
  panel: {
    label: 'Neighbourhood',
    sections: 'Panel sections',
    open: 'Open panel',
    collapse: 'Collapse panel',
    expand: 'Expand panel',
    close: 'Close',
  },
  places: {
    title: 'Places',
    subtitle: (count: number, district: string) =>
      `${String(count)} ${count === 1 ? 'spot' : 'spots'} around ${district}`,
    enter: 'Enter',
    enterLabel: (place: string) => `Enter: ${place}`,
    exit: 'Exit',
    exitLabel: (place: string) => `Exit: ${place}`,
    here: 'Here',
    backToTown: 'Back to town',
    currentLocation: 'Current location',
    note: 'More doors open soon: step into the cafe now, and other spots are on the way.',
  },
  characters: {
    title: 'Neighbours',
    subtitle: (count: number, district: string) =>
      `${String(count)} ${count === 1 ? 'person' : 'people'} living in ${district}`,
    talk: 'Talk',
    talkLabel: (name: string) => `Talk to ${name}`,
    note: 'Everyone is out and about on the map. Conversations in Korean are coming soon.',
  },
  profile: {
    title: 'Profile',
    heading: 'Your place in the neighbourhood',
    text: 'The words you learn and the neighbours you get to know will be collected here.',
  },
  map: {
    label: 'Town map',
    loading: 'Waking up the neighbourhood',
    unsupportedTitle: 'This browser can’t draw the town',
    unsupportedText:
      'Turn on hardware acceleration, or open Dongne in a recent Chrome, Safari or Firefox.',
    hint: 'WASD or arrows to walk, click to go there. Drag to pan, scroll to zoom.',
    controls: 'Map controls',
    joystick: 'Move character',
    zoomLevel: 'Zoom level',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    recenter: 'Back to the centre',
    grid: 'Tile grid',
    description: {
      title: (district: string) => `Town map of ${district}.`,
      places: (places: string) => `Places: ${places}.`,
      controls: 'Use WASD or arrow keys to walk, click the map to move, plus and minus to zoom.',
    },
  },
  notFound: {
    sign: 'Dead end',
    title: 'This street isn’t on the map',
    text: 'The address may be mistyped, or the place hasn’t been built yet.',
    back: 'Back to town',
  },
  error: {
    sign: 'Under construction',
    title: 'Something broke while drawing this screen',
    text: 'Reloading usually fixes it.',
    reload: 'Reload Dongne',
  },
};

export type Messages = typeof en;
