import { expect, test } from 'bun:test';
import { createApp } from '#backend/app.ts';
import { FrontendAssetsService } from '#backend/services/frontend-assets/service.ts';

const notFound = 404;
test('only hashed bundles are immutable and missing resources never return landing HTML', async () => {
  const frontend = new FrontendAssetsService({
    list: () =>
      new Map([
        ['/index.html', new Blob(['home'])],
        ['/assets/fonts.css', new Blob(['photo'])],
        ['/bundles/app-abc.js', new Blob(['script'])],
      ]),
  });
  const app = createApp({
    frontend,
    revision: 'test',
    photos: {
      list: () => Promise.resolve({ items: [], total: 0 }),
      read: () => Promise.resolve(null),
      upload: () => Promise.resolve('invalid'),
    },
  });
  const request = (path: string) => app.handle(new Request(`http://localhost${path}`));
  for (const path of [
    '/login',
    '/api/notes',
    '/api/auth/get-session',
    '/assets/missing.jpg',
    '/admin',
    '/manage',
    '/manage.html',
  ]) {
    expect((await request(path)).status, path).toBe(notFound);
  }
  for (const path of ['/', '/assets/fonts.css']) {
    expect((await request(path)).headers.get('cache-control')).toBe('no-cache');
  }
  expect((await request('/bundles/app-abc.js')).headers.get('cache-control')).toContain(
    'immutable',
  );
});
