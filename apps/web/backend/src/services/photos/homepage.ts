import { OWNER_USER_ID } from 'context-assets/lib/auth/owner-registration.ts';
import type { CollectionsServiceContract } from 'context-assets/services/collections/service.ts';
import type { HomepageRepositoryContract, Member } from '#backend/repositories/photos/homepage.ts';
import {
  type Homepage,
  originals,
  type Picture,
  type Section,
  sections,
} from '../../../../shared/homepage';

const keys = {
  'title-it': 'Title · Italiano',
  'text-it': 'Text · Italiano',
  'title-en': 'Title · English',
  'text-en': 'Text · English',
  order: 'Display order · lowest number first',
};
const properties = Object.entries(keys).map(([key, title]) => ({
  key,
  title,
  type: 'text' as const,
}));
const roles = {
  hero: ['cover', 'footer', 'logo'],
  craft: ['detail', 'studio'],
  bespoke: ['project'],
  gallery: ['scarf', 'boutique'],
} satisfies Record<Section, string[]>;

function schema(section: Section) {
  return [
    ...properties,
    {
      key: 'role',
      title: 'Placement · intro for pages',
      type: 'category' as const,
      options: ['intro', ...roles[section]],
    },
    { key: 'language', title: 'Page language', type: 'category' as const, options: ['it', 'en'] },
    { key: 'group-id', title: 'Group ID · one scarf or project', type: 'text' as const },
  ];
}

const step = 10;
const change = { clientName: 'GMG Seta', message: 'Initialize the bilingual homepage' };
const preparing = 'Preparing GMG Seta photographs';
function collectionId(section: Section) {
  return `homepage-${section}`;
}

function fields({
  picture,
  index,
  section,
}: {
  picture: Picture;
  index: number;
  section: Section;
}) {
  return {
    role: picture.role ?? roles[section][0]!,
    ...(section === 'hero' ? {} : { order: String(picture.order ?? (index + 1) * step) }),
    ...(picture.groupId ? { 'group-id': picture.groupId } : {}),
    'title-it': picture.title.it,
    'title-en': picture.title.en,
    'text-it': picture.text.it,
    'text-en': picture.text.en,
  };
}

function displayOrder(raw: string | undefined) {
  const value = raw?.trim();
  if (!value || !/^-?\d+(?:\.\d+)?$/.test(value)) {
    return undefined;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function published({ photo, fields }: Member): Picture[] {
  if (!photo || !fields) {
    return [];
  }
  const values: Record<string, string> = JSON.parse(fields);
  const title = { it: values['title-it']?.trim(), en: values['title-en']?.trim() };
  const text = { it: values['text-it']?.trim(), en: values['text-en']?.trim() };
  if (!title.it || !title.en || !text.it || !text.en) {
    return [];
  }
  return [
    {
      photo,
      order: displayOrder(values.order),
      role: values.role,
      groupId: values['group-id']?.trim() || values['scarf-id']?.trim() || undefined,
      title: { it: title.it, en: title.en },
      text: { it: text.it, en: text.en },
    },
  ];
}

// Preserve newest-first database order for ties and unnumbered members.
function ordered<T extends { order?: number }>(items: T[]) {
  const rank = (item: T) => item.order ?? Number.POSITIVE_INFINITY;
  // biome-ignore lint/complexity/useMaxParams: Array.sort passes two members to the comparator.
  return items.sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
}

function introductions(members: Member[]) {
  const result: Homepage['introductions'] = {};
  for (const section of sections) {
    const pages = ordered(
      members.flatMap((row) => {
        if (row.collection !== collectionId(section) || !row.title || !row.excerpt || !row.fields) {
          return [];
        }
        const fields: Record<string, string> = JSON.parse(row.fields);
        return [
          {
            language: fields.language,
            order: displayOrder(fields.order),
            title: row.title,
            text: row.excerpt,
          },
        ];
      }),
    );
    for (const { language, title, text } of pages) {
      if (language === 'it' || language === 'en') {
        result[section] ??= {};
        result[section][language] ??= { title, text };
      }
    }
  }
  return result;
}

function selectHomepage(members: Member[]): Homepage {
  function candidates(section: Section): Picture[] {
    const rows = members.filter((row) => row.collection === collectionId(section));
    return rows.length ? ordered(rows.flatMap(published)) : originals[section];
  }
  const artwork = candidates('hero');
  const hero = artwork.find((p) => !p.role || p.role === 'cover') ?? null;
  const footer = artwork.find((p) => p.role === 'footer') ?? null;
  const logo = artwork.find((p) => p.role === 'logo') ?? null;
  const used = new Set([hero?.photo, footer?.photo, logo?.photo]);
  function pictures(section: Exclude<Section, 'hero'>): Picture[] {
    const selected: Picture[] = [];
    for (const picture of candidates(section)) {
      if (used.has(picture.photo) || (picture.role && !roles[section].includes(picture.role))) {
        continue;
      }
      selected.push(picture);
      used.add(picture.photo);
    }
    return selected;
  }
  return {
    hero,
    footer,
    logo,
    craft: pictures('craft'),
    bespoke: pictures('bespoke'),
    gallery: pictures('gallery'),
    introductions: introductions(members),
  };
}

export class HomepageService {
  private readonly repository: HomepageRepositoryContract;
  private readonly collections: CollectionsServiceContract;
  constructor(input: {
    repository: HomepageRepositoryContract;
    collections: CollectionsServiceContract;
  }) {
    this.repository = input.repository;
    this.collections = input.collections;
  }

  async current(): Promise<Homepage> {
    const members = await this.repository.members(sections.map(collectionId));
    return selectHomepage(members);
  }

  async initialize(ownerId: string) {
    if (ownerId !== OWNER_USER_ID) {
      throw new Error('Unexpected photo library owner');
    }
    for (const section of sections) {
      await this.seed({ ownerId, section });
    }
  }

  private async seed({ ownerId, section }: { ownerId: string; section: Section }) {
    const readableId = collectionId(section);
    const previous = await this.collections.find({ ownerId, readableId });
    // A completed collection can be intentionally empty. Never restore removed members on reconnect.
    if (previous) {
      const missing = schema(section).filter(
        (field) => !previous.properties.some((p) => p.key === field.key),
      );
      if (missing.length) {
        const updated = await this.collections.update({
          ownerId,
          readableId,
          properties: [...previous.properties, ...missing],
          change,
        });
        if (updated.state !== 'saved') {
          throw new Error('Could not extend homepage collection');
        }
      }
      if (previous.description !== preparing) {
        return;
      }
    }
    if (!previous) {
      const created = await this.collections.create({
        ownerId,
        title: `Homepage ${section}`,
        description: preparing,
        properties: schema(section),
        change,
      });
      if (created.state !== 'saved') {
        throw new Error('Could not create homepage collection');
      }
    }
    for (const [index, original] of originals[section].entries()) {
      const result = await this.collections.updateMember({
        ownerId,
        change,
        resourceType: 'asset',
        readableId: original.photo,
        collections: { [readableId]: fields({ picture: original, index, section }) },
      });
      if (result.state === 'invalid_collection_property') {
        throw new Error(result.message);
      }
    }
    const result = await this.collections.update({
      ownerId,
      change,
      readableId,
      description: `GMG Seta ${section}. Publish only on request. Pages: role intro, language it/en. Photos: ${roles[section].join(' or ')}, title-it, text-it, title-en, text-en. Lowest order first. Match group-id for a scarf or project.`,
    });
    if (result.state !== 'saved') {
      throw new Error('Could not finish homepage collection');
    }
  }
}
export type HomepageReader = Pick<HomepageService, 'current'>;
