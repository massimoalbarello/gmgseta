import { editorial } from './editorial';
import { products } from './products';

export const heroPhoto = 'silk-detail';
export const details = [
  { id: 'hem', tab: 'tabHem', photo: 'hem-finishing-original', size: 2560 },
  { id: 'silk', tab: 'tabSilk', photo: 'craft-twill-original', size: 2142 },
  { id: 'print', tab: 'tabPrint', photo: 'craft-double-face-original', size: 2560 },
] as const;

// Seed identifiers also bound the JPEGs eligible for import.
export const originalPhotos = [
  heroPhoto,
  ...Object.values(editorial)
    .flat()
    .map((p) => p.photo),
  ...details.map((detail) => detail.photo),
  ...products.map((product) => product.photo),
] as const;
export type Photo = (typeof originalPhotos)[number];
export function photoUrl(name: string) {
  return `/assets/${name}.jpg${originalPhoto(name) ? '?v=2' : ''}`;
}
export function originalPhoto(value: string) {
  return originalPhotos.find((name) => name === value);
}
