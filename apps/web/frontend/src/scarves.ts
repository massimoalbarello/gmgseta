import type { Picture } from '../../shared/homepage';
import { type Product, products } from '../../shared/products';

export type Scarf = { cover: Picture; pictures: Picture[]; product?: Product };

// Server order determines both the cover and the position of each group.
export function groupPictures(pictures: Picture[]) {
  const groups = new Map<string, { cover: Picture; pictures: Picture[] }>();
  for (const picture of pictures) {
    const key = picture.groupId ? `group:${picture.groupId}` : `photo:${picture.photo}`;
    const group = groups.get(key);
    if (group) {
      group.pictures.push(picture);
    } else {
      groups.set(key, { cover: picture, pictures: [picture] });
    }
  }
  return [...groups.values()];
}

export function groupScarves(pictures: Picture[]): Scarf[] {
  return groupPictures(pictures).map((group) => ({
    ...group,
    product:
      products.find((item) => item.photo === group.cover.groupId) ??
      products.find((item) => group.pictures.some((p) => p.photo === item.photo)),
  }));
}
