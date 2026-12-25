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
const galleryProperties = [
  ...properties,
  { key: 'scarf-id', title: 'Scarf ID · same value groups photos', type: 'text' as const },
];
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
    ...(section === 'hero' ? {} : { order: String((index + 1) * step) }),
    ...(picture.scarfId ? { 'scarf-id': picture.scarfId } : {}),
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
      scarfId: values['scarf-id']?.trim() || undefined,
      title: { it: title.it, en: title.en },
      text: { it: text.it, en: text.en },
    },
  ];
}

function pictures({ section, members }: { section: Section; members: Member[] }): Picture[] {
  const rows = members.filter((row) => row.collection === collectionId(section));
  const initial = originals[section];
  if (!rows.length) {
    return initial;
  }
  // The stable sort preserves newest-first order for ties and unnumbered members.
  const rank = (picture: Picture) => picture.order ?? Number.POSITIVE_INFINITY;
  // biome-ignore lint/complexity/useMaxParams: Array.sort passes two pictures to the comparator.
  return rows.flatMap(published).sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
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
    return {
      hero: pictures({ section: 'hero', members })[0] ?? null,
      craft: pictures({ section: 'craft', members }),
      gallery: pictures({ section: 'gallery', members }),
    };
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
    if (previous && previous.description !== preparing) {
      return;
    }
    if (!previous) {
      const created = await this.collections.create({
        ownerId,
        title: `Homepage ${section}`,
        description: preparing,
        properties: section === 'gallery' ? galleryProperties : properties,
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
    const grouping =
      section === 'gallery' ? ' Match scarf-id to group pictures. First photo is the cover.' : '';
    const result = await this.collections.update({
      ownerId,
      change,
      readableId,
      description: `Public GMG Seta ${section}. Only add photos when asked to publish. Supply title-it, text-it, title-en and text-en. Lowest numeric order first.${grouping}`,
    });
    if (result.state !== 'saved') {
      throw new Error('Could not finish homepage collection');
    }
  }
}
export type HomepageReader = Pick<HomepageService, 'current'>;
