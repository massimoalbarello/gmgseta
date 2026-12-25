import type { PhotoRepositoryContract } from '#backend/repositories/photos/repository.ts';
import { type Photo, positions } from '../../../../shared/photos';

export const maxPhotoBytes = 10_485_760;
const maxPixels = 20_000_000;
export class PhotoService {
  private readonly repository: PhotoRepositoryContract;
  private readonly importing = new Map<Photo, Promise<void>>();
  constructor(repository: PhotoRepositoryContract) {
    this.repository = repository;
  }

  // Adopt the existing Nibrun volume lazily. A competing upload always wins.
  private async importOriginal(position: Photo) {
    const original = await this.repository.original(position);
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
    const version = await this.repository.store({ position, bytes });
    await this.repository.publish({ position, version, initial: true });
  }

  private async history(position: Photo) {
    const versions = await this.repository.versions(position);
    if (versions.length) {
      return versions;
    }
    let pending = this.importing.get(position);
    if (!pending) {
      pending = this.importOriginal(position).finally(() => this.importing.delete(position));
      this.importing.set(position, pending);
    }
    await pending;
    return this.repository.versions(position);
  }
  async list() {
    const items = [];
    for (const position of positions) {
      const versions = await this.history(position);
      items.push({ position, versions });
    }
    return items;
  }
  async read(position: Photo) {
    const [current] = await this.history(position);
    return current ? this.repository.content(current.version) : null;
  }
  async upload({ position, file }: { position: Photo; file: Blob }) {
    if (!file.size || file.size > maxPhotoBytes) {
      return false;
    }
    // Decode and re-encode uploads to strip metadata and reject corrupt files.
    const bytes = await this.normalize(file);
    if (!bytes || bytes.length > maxPhotoBytes) {
      return false;
    }
    await this.history(position);
    const version = await this.repository.store({ position, bytes });
    await this.repository.publish({ position, version, initial: false });
    return true;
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
  async restore({ position, version }: { position: Photo; version: string }) {
    const history = await this.repository.versions(position);
    if (
      !history.some((item) => item.version === version) ||
      !(await this.repository.content(version))
    ) {
      return false;
    }
    await this.repository.publish({ position, version, initial: false });
    return true;
  }
}
export type PhotoServiceContract = Pick<PhotoService, 'list' | 'read' | 'upload' | 'restore'>;
