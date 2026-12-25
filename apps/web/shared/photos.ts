export const photos = {
  hero: 'silk-detail',
  hem: 'hem-finishing-original',
  silk: 'craft-twill-original',
  print: 'craft-double-face-original',
  blossom: 'collection-blossom',
  blue: 'collection-blue',
  pop: 'collection-pop',
  paisley: 'collection-paisley',
  portals: 'collection-portals',
  cathedral: 'collection-cathedral',
  circle: 'collection-circle',
  marble: 'collection-marble',
  persian: 'collection-persian',
} as const;
export type Photo = (typeof photos)[keyof typeof photos];
export const positions = Object.values(photos);
export function photoUrl(position: Photo) {
  return `/assets/${position}.jpg`;
}
export function photoPosition(value: string) {
  return positions.find((name) => name === value);
}
