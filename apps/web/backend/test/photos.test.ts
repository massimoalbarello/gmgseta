import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '#backend/app.ts';
import { openPhotoDatabase } from '#backend/db/photos.ts';
import { PhotoRepository } from '#backend/repositories/photos/repository.ts';
import { PhotoService } from '#backend/services/photos/service.ts';
import { heroPhoto, photoUrl } from '../../shared/photos';
import { sampleJpeg } from '../../test/fixtures';

const unauthorized = 401;
const notFound = 404;
const badRequest = 400;
const dark = 30;
const light = 210;
const conflict = 409;
test('uploads are private, immutable and cannot replace a site photo', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gmg-test-'));
  const db = await openPhotoDatabase(folder);
  try {
    const token = crypto.randomUUID();
    const headers = { authorization: `Bearer ${token}` };
    const repository = new PhotoRepository({
      db,
      ownerId: 'test',
      dataFolder: folder,
      source: join(folder, 'originals'),
    });
    const photos = new PhotoService(repository);
    const app = createApp({
      photos,
      token,
      revision: 'test',
      frontend: { routes: () => new Map() },
    });
    const request = ({ path, ...init }: { path: string } & RequestInit) =>
      app.handle(new Request(`http://localhost${path}`, init));
    const post = ({ name = 'new-scarf', bytes = sampleJpeg(dark), authorized = true } = {}) => {
      const body = new FormData();
      body.append('file', new File([new Uint8Array(bytes)], 'photo.jpg', { type: 'image/jpeg' }));
      return request({
        path: `/api/photos/${name}`,
        method: 'POST',
        headers: authorized ? headers : {},
        body,
      });
    };
    expect((await request({ path: '/api/photos' })).status).toBe(unauthorized);
    expect((await post({ authorized: false })).status).toBe(unauthorized);
    expect((await post({ name: heroPhoto })).status).toBe(conflict);
    expect((await post({ bytes: Buffer.from('invalid') })).status).toBe(badRequest);
    expect((await post()).ok).toBe(true);
    const original = await repository.content('new-scarf');
    expect(original).toBeTruthy();
    expect((await post({ bytes: sampleJpeg(light) })).status).toBe(conflict);
    expect(await (await repository.content('new-scarf'))?.bytes()).toEqual(await original?.bytes());
    expect(await (await request({ path: '/api/photos', headers })).json()).toEqual({
      items: ['new-scarf'],
      total: 1,
    });
    expect(await (await request({ path: '/api/photos?offset=1', headers })).json()).toEqual({
      items: [],
      total: 1,
    });
    expect((await request({ path: '/assets/new-scarf.jpg' })).status).toBe(notFound);
    expect((await request({ path: photoUrl(heroPhoto) })).status).toBe(notFound);
    expect(
      (await request({ path: '/api/photos/new-scarf/restore', headers, method: 'POST' })).status,
    ).toBe(notFound);
  } finally {
    await db.close();
    await rm(folder, { recursive: true, force: true });
  }
});
