import { join } from 'node:path';
import type { SQL } from 'bun';
import { createLocalStorage } from 'context-assets/lib/storage/client.ts';
import { AssetsRepository } from 'context-assets/repositories/assets/repository.ts';
import { AssetsService } from 'context-assets/services/assets/service.ts';
import type { Photo } from '../../../../shared/photos';

export interface PhotoRepositoryContract {
  original(name: Photo): Promise<Blob | null>;
  store(input: { name: string; bytes: Uint8Array }): Promise<'ready' | 'conflict' | 'invalid'>;
  list(offset: number): Promise<{ items: string[]; total: number }>;
  content(name: string): Promise<Blob | null>;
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
  async original(name: Photo) {
    const file = Bun.file(join(this.source, `${name}.jpg`));
    return (await file.exists()) ? file : null;
  }
  async store({ name, bytes }: { name: string; bytes: Uint8Array }) {
    const ownerId = this.ownerId;
    // The isolated site library has a service owner with no login credentials.
    await this.db`insert into auth_user(id,name,email,"emailVerified","createdAt","updatedAt")
 values(${ownerId},'GMG Seta',${`${ownerId}@gmgseta.invalid`},0,current_timestamp,current_timestamp)
 on conflict(id) do nothing`;
    const hash = new Bun.CryptoHasher('sha256').update(bytes).digest('hex');
    const result = await this.assets.import({
      asset: {
        ownerId,
        readableId: name,
        name,
        contentHash: hash,
        sizeBytes: bytes.byteLength,
      },
      read: () => Promise.resolve(new Blob([new Uint8Array(bytes)]).stream()),
      signal: new AbortController().signal,
      change: { clientName: 'GMG Seta', message: `Add image for ${name}` },
    });
    return result.state;
  }
  async list(offset: number) {
    const limit = 100;
    const page = await this.assets.list({ ownerId: this.ownerId, limit, offset });
    return { items: page.items.map((asset) => asset.readableId), total: page.total };
  }
  async content(name: string) {
    const file = await this.assets.content({ ownerId: this.ownerId, readableId: name });
    return file?.asset.mediaType === 'image/jpeg' ? file.blob : null;
  }
}
