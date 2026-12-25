import { join } from 'node:path';
import type { SQL } from 'bun';
import { createLocalStorage } from 'context-assets/lib/storage/client.ts';
import { AssetsRepository } from 'context-assets/repositories/assets/repository.ts';
import { AssetsService } from 'context-assets/services/assets/service.ts';
import type { Photo } from '../../../../shared/photos';

export type Version = { position: Photo; version: string; publishedAt: string };
type Publish = { position: Photo; version: string; initial: boolean };
export interface PhotoRepositoryContract {
  original(position: Photo): Promise<Blob | null>;
  store(input: { position: Photo; bytes: Uint8Array }): Promise<string>;
  publish(input: Publish): Promise<void>;
  versions(position: Photo): Promise<Version[]>;
  content(version: string): Promise<Blob | null>;
}

export class PhotoRepository implements PhotoRepositoryContract {
  private readonly assets: AssetsService;
  private readonly db: SQL;
  private readonly ownerId: string;
  private readonly source: string;
  constructor(input: { db: SQL; ownerId: string; dataFolder: string; source: string }) {
    this.db = input.db;
    this.ownerId = input.ownerId;
    this.source = input.source;
    this.assets = new AssetsService({
      assets: new AssetsRepository(input.db),
      storage: createLocalStorage({ dataFolder: input.dataFolder }),
    });
  }
  async original(position: Photo) {
    const file = Bun.file(join(this.source, `${position}.jpg`));
    return (await file.exists()) ? file : null;
  }
  async store({ position, bytes }: { position: Photo; bytes: Uint8Array }) {
    const ownerId = this.ownerId;
    // The isolated site library has a service owner with no login credentials.
    await this.db`insert into auth_user(id,name,email,"emailVerified","createdAt","updatedAt")
 values(${ownerId},'GMG Seta',${`${ownerId}@gmgseta.invalid`},0,current_timestamp,current_timestamp)
 on conflict(id) do nothing`;
    const hash = new Bun.CryptoHasher('sha256').update(bytes).digest('hex');
    const result = await this.assets.import({
      asset: {
        ownerId,
        readableId: hash,
        name: position,
        contentHash: hash,
        sizeBytes: bytes.byteLength,
      },
      read: () => Promise.resolve(new Blob([new Uint8Array(bytes)]).stream()),
      signal: new AbortController().signal,
      change: { clientName: 'GMG Seta', message: `Add image for ${position}` },
    });
    if (result.state !== 'ready') {
      throw new Error('Could not store photo');
    }
    return result.readableId;
  }
  async publish({ position, version, initial }: Publish) {
    await this.db`insert into gmg_photo_version(owner_id,position,readable_id,published_at)
 select ${this.ownerId},${position},${version},${new Date().toISOString()}
 where not exists (
 select 1 from (select readable_id from gmg_photo_version
 where owner_id=${this.ownerId} and position=${position} order by sequence desc limit 1)
 where ${initial ? 1 : 0}=1 or readable_id=${version})`;
  }
  async versions(position: Photo): Promise<Version[]> {
    return await this.db`select position, readable_id as version, max(published_at) as "publishedAt"
 from gmg_photo_version where owner_id=${this.ownerId} and position=${position}
 group by position,readable_id order by max(sequence) desc`;
  }
  async content(version: string) {
    const file = await this.assets.content({ ownerId: this.ownerId, readableId: version });
    return file?.asset.mediaType === 'image/jpeg' ? file.blob : null;
  }
}
