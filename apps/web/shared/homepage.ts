import { copy, type Language } from './content';
import { details, heroPhoto } from './photos';
import { products } from './products';

type Translation = Record<Language, string>;
export type Picture = {
  photo: string;
  title: Translation;
  text: Translation;
  order?: number;
  scarfId?: string;
};
export type Homepage = { hero: Picture | null; craft: Picture[]; gallery: Picture[] };
export const sections = ['hero', 'craft', 'gallery'] as const;
export type Section = (typeof sections)[number];

export const originals = {
  hero: [
    {
      photo: heroPhoto,
      title: { it: 'VINTAGE LAKE COMO', en: 'VINTAGE LAKE COMO' },
      text: { it: copy.it.heroImageLabel, en: copy.en.heroImageLabel },
    },
  ],
  craft: details.map(({ photo, id }) => ({
    photo,
    title: { it: copy.it[`${id}Title`], en: copy.en[`${id}Title`] },
    text: { it: copy.it[`${id}Copy`], en: copy.en[`${id}Copy`] },
  })),
  gallery: products.map(({ photo, title, story }) => ({
    photo,
    scarfId: photo,
    title: { it: title, en: title },
    text: story,
  })),
} satisfies Record<Section, Picture[]>;

export function displays({ homepage, name }: { homepage: Homepage; name: string }) {
  return (
    homepage.hero?.photo === name ||
    homepage.craft.some((p) => p.photo === name) ||
    homepage.gallery.some((p) => p.photo === name)
  );
}
