import { copy, type Language } from './content';
import { editorial } from './editorial';
import { details, heroPhoto } from './photos';
import { products } from './products';

type Translation = Record<Language, string>;
export type Picture = {
  photo: string;
  title: Translation;
  text: Translation;
  order?: number;
  groupId?: string;
  role?: string;
};
export type Editorial = { title: string; text: string };
export type Homepage = {
  hero: Picture | null;
  footer: Picture | null;
  logo: Picture | null;
  craft: Picture[];
  bespoke: Picture[];
  gallery: Picture[];
  introductions: Partial<Record<Section, Partial<Record<Language, Editorial>>>>;
};
export const sections = ['hero', 'craft', 'bespoke', 'gallery'] as const;
export type Section = (typeof sections)[number];

export const originals = {
  hero: [
    {
      photo: heroPhoto,
      title: { it: 'VINTAGE LAKE COMO', en: 'VINTAGE LAKE COMO' },
      text: { it: copy.it.heroImageLabel, en: copy.en.heroImageLabel },
    },
  ],
  craft: [
    ...details.map(({ photo, id }) => ({
      photo,
      title: { it: copy.it[`${id}Title`], en: copy.en[`${id}Title`] },
      text: { it: copy.it[`${id}Copy`], en: copy.en[`${id}Copy`] },
    })),
    ...editorial.studio,
  ],
  bespoke: [...editorial.project],
  gallery: [
    ...products.map(({ photo, title, story }) => ({
      photo,
      groupId: photo,
      title: { it: title, en: title },
      text: story,
    })),
    ...editorial.boutique,
  ],
} satisfies Record<Section, Picture[]>;

export function displays({ homepage, name }: { homepage: Homepage; name: string }) {
  return (
    homepage.hero?.photo === name ||
    homepage.footer?.photo === name ||
    homepage.logo?.photo === name ||
    homepage.craft.some((p) => p.photo === name) ||
    homepage.bespoke.some((p) => p.photo === name) ||
    homepage.gallery.some((p) => p.photo === name)
  );
}
