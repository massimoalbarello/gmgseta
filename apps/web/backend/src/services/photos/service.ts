import type { PhotoRepositoryContract } from '#backend/repositories/photos/repository.ts';
import { originalPhoto, originalPhotos, type Photo } from '../../../../shared/photos';
import { maxPhotoBytes, maxPixels } from './assets.ts';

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

  // The first approved client should see the original collection even on a quiet site.
  async importSitePhotos() {
    for (const name of originalPhotos) {
      if (!(await this.repository.exists(name))) {
        await this.ensureImported(name);
      }
    }
  }

  async read(name: string) {
    const stored = await this.repository.content(name);
    if (stored) {
      return stored;
    }
    const original = originalPhoto(name);
    if (!original) {
      return null;
    }
    await this.ensureImported(original);
    return this.repository.content(name);
  }
  private async ensureImported(name: Photo) {
    let pending = this.importing.get(name);
    if (!pending) {
      pending = this.importOriginal(name).finally(() => this.importing.delete(name));
      this.importing.set(name, pending);
    }
    await pending;
  }
}
export type PhotoServiceContract = Pick<PhotoService, 'read'>;
