import type { PhotoRepositoryContract } from '#backend/repositories/photos/repository.ts';
import { type Photo, publicPhoto } from '../../../../shared/photos';

export const maxPhotoBytes = 10_485_760;
const maxPixels = 20_000_000;
export class PhotoService {
  private readonly repository: PhotoRepositoryContract;
  private readonly importing = new Map<Photo, Promise<void>>();
  constructor(repository: PhotoRepositoryContract) {
    this.repository = repository;
  }

  // Adopt the existing Nibrun volume lazily.
  private async importOriginal(name: Photo) {
    const original = await this.repository.original(name);
    if (!original) {
      return;
    }
    if (original.size > maxPhotoBytes) {
      throw new Error('Original is too large');
    }
    const bytes = await original.bytes();
    const info = await new Bun.Image(bytes, { maxPixels }).metadata();
    if (info.format !== 'jpeg') {
      throw new Error('Original must be a JPEG');
    }
    if ((await this.repository.store({ name, bytes })) !== 'ready') {
      throw new Error('Could not import original photo');
    }
  }

  list(offset: number) {
    return this.repository.list(offset);
  }
  async read(name: Photo) {
    const stored = await this.repository.content(name);
    if (stored) {
      return stored;
    }
    let pending = this.importing.get(name);
    if (!pending) {
      pending = this.importOriginal(name).finally(() => this.importing.delete(name));
      this.importing.set(name, pending);
    }
    await pending;
    return this.repository.content(name);
  }
  async upload({ name, file }: { name: string; file: Blob }) {
    // Even before the first read, an upload cannot claim a photo used by the site.
    if (publicPhoto(name)) {
      return 'conflict' as const;
    }
    if (!file.size || file.size > maxPhotoBytes) {
      return 'invalid' as const;
    }
    const bytes = await this.normalize(file);
    if (!bytes || bytes.length > maxPhotoBytes) {
      return 'invalid' as const;
    }
    return this.repository.store({ name, bytes });
  }
  private async normalize(file: Blob) {
    try {
      const image = new Bun.Image(await file.bytes(), { maxPixels });
      const meta = await image.metadata();
      if (!['jpeg', 'png', 'webp'].includes(meta.format)) {
        return null;
      }
      const quality = 92;
      return await image.jpeg({ quality }).bytes();
    } catch {
      return null;
    }
  }
}
export type PhotoServiceContract = Pick<PhotoService, 'list' | 'read' | 'upload'>;
