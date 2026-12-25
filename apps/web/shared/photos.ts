import { products } from './products';

export const heroPhoto = 'silk-detail';
export const details = [
  { id: 'hem', tab: 'tabHem', photo: 'hem-finishing-original', size: 2560 },
  { id: 'silk', tab: 'tabSilk', photo: 'craft-twill-original', size: 2142 },
  { id: 'print', tab: 'tabPrint', photo: 'craft-double-face-original', size: 2560 },
] as const;

// Only photos actually used by this build are available on the public site.
export const publicPhotos = [
  heroPhoto,
  ...details.map((detail) => detail.photo),
  ...products.map((product) => product.photo),
] as const;
export type Photo = (typeof publicPhotos)[number];
export function photoUrl(name: Photo) {
  return `/assets/${name}.jpg`;
}
export function publicPhoto(value: string) {
  return publicPhotos.find((name) => name === value);
}
