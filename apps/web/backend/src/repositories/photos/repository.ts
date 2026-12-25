import { join } from 'node:path';
import type { SQL } from 'bun';
import { OWNER_USER_ID } from 'context-assets/lib/auth/owner-registration.ts';
import type { AssetsService } from 'context-assets/services/assets/service.ts';
import type { Photo } from '../../../../shared/photos';
import { readEditorialOriginal } from './editorial.ts';

export interface PhotoRepositoryContract {
  original(name: Photo): Promise<Blob | null>;
  store(input: { name: string; bytes: Uint8Array }): Promise<'ready' | 'conflict' | 'invalid'>;
  exists(name: Photo): Promise<boolean>;
  content(name: string): Promise<Blob | null>;
}

// The site must serve originals before anyone registers a passkey. Creating the
// Context Use owner here would make passkey registration impossible.
export const originalOwner = 'gmgseta';
export class PhotoRepository implements PhotoRepositoryContract {
  private readonly assets: AssetsService;
  private readonly db: SQL;
  private readonly source: string;
  constructor(input: { db: SQL; assets: AssetsService; source: string }) {
    this.db = input.db;
    this.assets = input.assets;
    this.source = input.source;
  }
  private async owner() {
    const rows = await this.db`select id from auth_user where id=${OWNER_USER_ID}`;
    return rows.length ? OWNER_USER_ID : originalOwner;
  }
  async original(name: Photo) {
    const original = await this.assets.content({ ownerId: originalOwner, readableId: name });
    if (original) {
      return original.blob;
    }
    const file = Bun.file(join(this.source, `${name}.jpg`));
    return (await file.exists()) ? file : readEditorialOriginal(name);
  }
  async store({ name, bytes }: { name: string; bytes: Uint8Array }) {
    const ownerId = await this.owner();
    if (ownerId === originalOwner) {
      await this.db`insert into auth_user(id,name,email,"emailVerified","createdAt","updatedAt")
 values(${ownerId},'GMG Seta',${`${ownerId}@gmgseta.invalid`},0,current_timestamp,current_timestamp)
 on conflict(id) do nothing`;
    }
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
  async exists(name: Photo) {
    return Boolean(
      await this.assets.preview({
        ownerId: await this.owner(),
        readableId: name,
        includeArchived: true,
      }),
    );
  }
  async content(name: string) {
    const file = await this.assets.content({ ownerId: await this.owner(), readableId: name });
    return file?.asset.mediaType === 'image/jpeg' ? file.blob : null;
  }
}
