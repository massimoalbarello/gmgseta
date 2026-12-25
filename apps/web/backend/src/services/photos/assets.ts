import { readableIdFrom } from 'context-assets/models/readable-ids/model.ts';
import { type AssetCreateResult, AssetsService } from 'context-assets/services/assets/service.ts';
import { sections } from '../../../../shared/homepage';
import { originalPhoto } from '../../../../shared/photos';

export const maxPhotoBytes = 10_485_760;
export const maxPixels = 20_000_000;

async function jpeg(file: Blob) {
  if (!file.size || file.size > maxPhotoBytes) {
    return null;
  }
  try {
    const image = new Bun.Image(await file.bytes(), { maxPixels });
    const meta = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(meta.format)) {
      return null;
    }
    const quality = 92;
    const bytes = await image.jpeg({ quality }).bytes();
    return bytes.length <= maxPhotoBytes
      ? new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' })
      : null;
  } catch {
    return null;
  }
}

// Keep Context Use's transfer protocol and immutable storage, with the site's image policy.
export class PhotoAssets extends AssetsService {
  override async create(input: Parameters<AssetsService['create']>[0]): Promise<AssetCreateResult> {
    if (originalPhoto(readableIdFrom(input.name.trim()))) {
      return {
        state: 'invalid',
        message: 'This name belongs to a published photo. Choose a new name.',
      };
    }
    const file = await jpeg(input.file);
    if (!file) {
      return {
        state: 'invalid',
        message: 'Use a JPEG, PNG or WebP up to 10 MiB and 20 megapixels.',
      };
    }
    return super.create({ ...input, file });
  }

  override async archive(input: Parameters<AssetsService['archive']>[0]) {
    const asset = await this.detail({ ownerId: input.ownerId, readableId: input.readableId });
    if (sections.some((section) => asset?.collections?.[`homepage-${section}`])) {
      return { state: 'resource_published' } as const;
    }
    return super.archive(input);
  }
}
