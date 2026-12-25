import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '#backend/app.ts';
import { openPhotoDatabase } from '#backend/db/photos.ts';
import { PhotoRepository } from '#backend/repositories/photos/repository.ts';
import { PhotoService } from '#backend/services/photos/service.ts';
import { sampleJpeg } from '../../test/fixtures';

const unauthorized = 401;
const notFound = 404;
const badRequest = 400;
const dark = 30;
const light = 210;
test('only managers can publish and restore, and a slot cannot read another slot’s history', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gmg-test-'));
  const db = await openPhotoDatabase(folder);
  try {
    const token = crypto.randomUUID();
    const headers = { authorization: `Bearer ${token}` };
    const photos = new PhotoService(
      new PhotoRepository({
        db,
        ownerId: 'test',
        dataFolder: folder,
        source: join(folder, 'originals'),
      }),
    );
    const app = createApp({
      photos,
      token,
      revision: 'test',
      frontend: { routes: () => new Map() },
    });
    const request = ({ path, ...init }: { path: string } & RequestInit) =>
      app.handle(new Request(`http://localhost${path}`, init));
    const post = ({ bytes, authorized }: { bytes: Uint8Array; authorized: boolean }) => {
      const body = new FormData();
      body.append('file', new File([new Uint8Array(bytes)], 'photo.jpg', { type: 'image/jpeg' }));
      return request({
        path: '/api/photos/silk-detail',
        method: 'POST',
        headers: authorized ? headers : {},
        body,
      });
    };
    const read = async () => await (await request({ path: '/assets/silk-detail.jpg' })).bytes();
    expect((await request({ path: '/api/photos' })).status).toBe(unauthorized);
    expect((await post({ bytes: sampleJpeg(), authorized: false })).status).toBe(unauthorized);
    expect((await request({ path: '/assets/silk-detail.jpg' })).status).toBe(notFound);
    expect((await post({ bytes: sampleJpeg(dark), authorized: true })).ok).toBe(true);
    const first = await read();
    const [item] = await photos.list();
    const version = item!.versions[0]!.version;
    expect((await post({ bytes: Buffer.from('invalid'), authorized: true })).status).toBe(
      badRequest,
    );
    expect(await read()).toEqual(first);
    expect((await post({ bytes: sampleJpeg(light), authorized: true })).ok).toBe(true);
    expect(await read()).not.toEqual(first);
    const restore = (position: string) =>
      request({
        path: `/api/photos/${position}/restore`,
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ version }),
      });
    expect((await restore('collection-blue')).status).toBe(notFound);
    expect((await restore('silk-detail')).ok).toBe(true);
    expect(await read()).toEqual(first);
  } finally {
    await db.close();
    await rm(folder, { recursive: true, force: true });
  }
});
