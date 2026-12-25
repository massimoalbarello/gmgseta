import { rename, rm, writeFile } from 'node:fs/promises';
import { OWNER_USER_ID } from 'context-assets/lib/auth/owner-registration.ts';
import type { StorageClient } from 'context-assets/lib/storage/storage.ts';
import type { AssetsRepositoryContract } from 'context-assets/repositories/assets/repository.ts';
import { originalPhotos } from '../../../../shared/photos';
import { originalOwner } from './repository';

// Only the original site photos have a second, pre-registration copy on this volume.
// Check before serving requests so a repair cannot race an edit or expose a partial file.
export async function recoverSitePhotos({
  assets,
  storage,
}: {
  assets: AssetsRepositoryContract;
  storage: StorageClient;
}) {
  for (const readableId of originalPhotos) {
    const target = await assets.find({ ownerId: OWNER_USER_ID, readableId });
    if (
      target?.mediaType !== 'image/jpeg' ||
      target.storageKey !== `${OWNER_USER_ID}/assets/${target.id}/content.jpg`
    ) {
      continue;
    }
    const file = storage.file(target.storageKey);
    if (file.size !== target.sizeBytes || (await file.slice(0, 1).bytes())[0] !== 0) {
      continue;
    }
    const source = await assets.find({ ownerId: originalOwner, readableId });
    if (
      source?.contentHash !== target.contentHash ||
      source.storageKey !== `${originalOwner}/assets/${source.id}/content.jpg`
    ) {
      continue;
    }
    const original = storage.file(source.storageKey);
    if (original.size !== target.sizeBytes) {
      continue;
    }
    const bytes = await original.bytes();
    if (
      bytes.length !== target.sizeBytes ||
      Bun.SHA256.hash(bytes, 'hex') !== target.contentHash ||
      (await file.bytes()).some(Boolean)
    ) {
      continue;
    }
    await replaceLocalPhoto({ file, bytes });
  }
}

async function replaceLocalPhoto({ file, bytes }: { file: Blob; bytes: Uint8Array }) {
  if (!('name' in file) || typeof file.name !== 'string') {
    throw new Error('Photo recovery requires local storage');
  }
  const temporary = `${file.name}.${crypto.randomUUID()}.tmp`;
  try {
    await writeFile(temporary, bytes, { flag: 'wx', flush: true });
    await rename(temporary, file.name);
  } finally {
    await rm(temporary, { force: true });
  }
}
