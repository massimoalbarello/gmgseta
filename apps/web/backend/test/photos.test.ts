import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLocalStorage } from 'context-assets/lib/storage/client.ts';
import { AssetsRepository } from 'context-assets/repositories/assets/repository.ts';
import { openPhotoDatabase } from '#backend/db/photos.ts';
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
    expect((await assets.archive({ ...input, readableId: heroPhoto })).state).toBe(
      'resource_published',
    );
  } finally {
    await db.close();
    await rm(dataFolder, { recursive: true, force: true });
  }
});
