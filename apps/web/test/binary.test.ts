import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startBinary } from '@repo/build-tools/binary-check';
import { heroPhoto, photoUrl } from '../shared/photos';
import { createFixtures, sampleJpeg } from './fixtures';

test('standalone binary embeds both languages and reopens its external photo library', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gmgseta-'));
  try {
    const dataFolder = join(folder, 'data');
    await createFixtures(dataFolder);
    const config = {
      executable: join(import.meta.dir, '../dist/app'),
      cwd: folder,
      env: { DATA_FOLDER: dataFolder, NIBRUN_HOSTNAME: '', ADMIN_SETUP_CODE: '' },
    };
    await using app = await startBinary(config);
    const health = await app.request({ path: '/api/health' });
    expect(await health.json()).toEqual({
      status: 'ok',
      revision: process.env.BUILD_REVISION ?? 'local',
    });
    const home = await (await app.request({ path: '/' })).text();
    expect(home).toContain('progettazione e produzione di accessori tessili personalizzati');
    const english = await (await app.request({ path: '/?lang=en' })).text();
    expect(english).toContain('custom textile accessories for brands and businesses');
    expect(english).toContain('lang="en"');
    for (const html of [home, english]) {
      expect(html).not.toContain('/admin');
    }
    const admin = await app.request({ path: '/admin' });
    expect(admin.headers.get('cache-control')).toBe('no-store');
    expect(await admin.text()).toContain('noindex');
    const files = new Set(
      [...home.matchAll(/(?:src|href)="(\/(?:assets|bundles)\/[^"]+)"/g)].map((match) => match[1]!),
    );
    expect(files.has(photoUrl(heroPhoto))).toBe(true);
    expect([...files].some((path) => path.endsWith('.js'))).toBe(true);
    for (const path of files) {
      const response = await app.request({ path });
      expect(response.ok, path).toBe(true);
      expect((await response.arrayBuffer()).byteLength, path).toBeGreaterThan(0);
      if (path.endsWith('.js')) {
        expect(response.headers.get('content-type')).toContain('javascript');
      }
    }
    const notFound = 404;
    const unavailable = 503;
    expect((await app.request({ path: '/api/photos' })).status).toBe(notFound);
    expect(
      (await app.request({ path: '/api/auth/passkey/generate-register-options' })).status,
    ).toBe(unavailable);
    await app.stop();
    await rm(join(dataFolder, 'assets'), { recursive: true });
    await using restarted = await startBinary(config);
    const photo = await restarted.request({ path: photoUrl(heroPhoto) });
    expect(await photo.bytes()).toEqual(new Uint8Array(sampleJpeg()));
    await restarted.stop();
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
