import type { Picture } from '../../shared/homepage';
import { type Product, products } from '../../shared/products';

export type Scarf = { cover: Picture; pictures: Picture[]; product?: Product };

// The server has already sorted the pictures. Map insertion order makes the
// first visible member both the cover and the position of its scarf.
export function groupScarves(pictures: Picture[]) {
  const groups = new Map<string, Scarf>();
  for (const picture of pictures) {
    const key = picture.scarfId ? `group:${picture.scarfId}` : `photo:${picture.photo}`;
    const group = groups.get(key);
    if (group) {
      group.pictures.push(picture);
      group.product ??= products.find((item) => item.photo === picture.photo);
    } else {
      const product =
        products.find((item) => item.photo === picture.scarfId) ??
        products.find((item) => item.photo === picture.photo);
      groups.set(key, { cover: picture, pictures: [picture], product });
    }
  }
  return [...groups.values()];
}
