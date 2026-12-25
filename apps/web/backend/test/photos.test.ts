import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OWNER_USER_ID } from 'context-assets/lib/auth/owner-registration.ts';
import { createLocalStorage } from 'context-assets/lib/storage/client.ts';
import { AssetsRepository } from 'context-assets/repositories/assets/repository.ts';
import { openPhotoDatabase } from '#backend/db/photos.ts';
import { recoverSitePhotos } from '#backend/repositories/photos/recovery.ts';
import { originalOwner, PhotoRepository } from '#backend/repositories/photos/repository.ts';
import { PhotoAssets } from '#backend/services/photos/assets.ts';
import { heroPhoto } from '../../shared/photos';
import { sampleJpeg } from '../../test/fixtures';

test('MCP photo writes reject invalid files and protect images referenced by the site', async () => {
  const dataFolder = await mkdtemp(join(tmpdir(), 'gmg-assets-'));
  const db = await openPhotoDatabase(dataFolder);
  try {
    const assets = new PhotoAssets({
      assets: new AssetsRepository(db),
      storage: createLocalStorage({ dataFolder }),
    });
    const input = { ownerId: 'test', change: { clientName: 'Test', message: 'Test upload' } };
    const image = new Blob([new Uint8Array(sampleJpeg())]);
    expect(
      (await assets.create({ ...input, name: 'new', file: new Blob(['invalid']) })).state,
    ).toBe('invalid');
    expect(
      (await assets.create({ ...input, name: heroPhoto.replaceAll('-', ' '), file: image })).state,
    ).toBe('invalid');
  } finally {
    await db.close();
    await rm(dataFolder, { recursive: true, force: true });
  }
});

test('only zero-filled owner photos recover from a matching original', async () => {
  const dataFolder = await mkdtemp(join(tmpdir(), 'gmg-restore-'));
  const db = await openPhotoDatabase(dataFolder);
  try {
    const storage = createLocalStorage({ dataFolder });
    const assets = new AssetsRepository(db);
    const repository = new PhotoRepository({
      db,
      assets: new PhotoAssets({ assets, storage }),
      source: dataFolder,
    });
    const bytes = new Uint8Array(sampleJpeg());
    const photo = { name: heroPhoto, bytes };
    await repository.store(photo);
    await db`insert into auth_user(id,name,email,"emailVerified","createdAt","updatedAt")
      values(${OWNER_USER_ID},'Owner','owner@test.invalid',0,current_timestamp,current_timestamp)`;
    await repository.store(photo);
    const key = async (ownerId: string) =>
      (await assets.find({ ownerId, readableId: heroPhoto }))!.storageKey;
    const source = await key(originalOwner);
    const target = await key(OWNER_USER_ID);
    const empty = new Uint8Array(bytes.length);
    await storage.write(target, new Blob([empty]));
    await storage.write(source, new Blob([empty]));
    await recoverSitePhotos({ assets, storage });
    expect(await storage.file(target).bytes()).toEqual(empty);
    await storage.write(source, new Blob([bytes]));
    await recoverSitePhotos({ assets, storage });
    expect(await storage.file(target).bytes()).toEqual(bytes);
    empty[empty.length - 1] = 1;
    await storage.write(target, new Blob([empty]));
    await recoverSitePhotos({ assets, storage });
    expect(await storage.file(target).bytes()).toEqual(empty);
  } finally {
    await db.close();
    await rm(dataFolder, { recursive: true, force: true });
  }
});

test('a missing editorial photo stays unavailable until a local original is supplied', async () => {
  const dataFolder = await mkdtemp(join(tmpdir(), 'gmg-editorial-'));
  const db = await openPhotoDatabase(dataFolder);
  try {
    const repository = new PhotoRepository({
      db,
      assets: new PhotoAssets({
        assets: new AssetsRepository(db),
        storage: createLocalStorage({ dataFolder }),
      }),
      source: dataFolder,
    });
    const name = 'atelier-disegno';
    expect(await repository.original(name)).toBeNull();
    const bytes = new Uint8Array(sampleJpeg());
    await Bun.write(join(dataFolder, `${name}.jpg`), bytes);
    expect(await (await repository.original(name))?.bytes()).toEqual(bytes);
  } finally {
    await db.close();
    await rm(dataFolder, { recursive: true, force: true });
  }
});
