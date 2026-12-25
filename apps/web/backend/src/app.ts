import { type AnyElysia, Elysia, redirect } from 'elysia';
import type { FrontendAssetsServiceContract } from '#backend/services/frontend-assets/service.ts';
import type { PhotoServiceContract } from '#backend/services/photos/service.ts';
import { publicPhoto } from '../../shared/photos';

export function createApp({
  frontend,
  revision,
  photos,
  connections,
}: {
  frontend: FrontendAssetsServiceContract;
  revision: string;
  photos: PhotoServiceContract;
  connections: AnyElysia;
}) {
  const routes = frontend.routes();
  return new Elysia()
    .get('/api/health', ({ set }) => {
      set.headers['cache-control'] = 'no-store';
      return { status: 'ok', revision };
    })
    .use(connections)
    .get('/admin.html', () => redirect('/admin'))
    .get('/admin', ({ status }) => {
      const response = routes.get('/admin.html')?.clone();
      if (!response) {
        return status('Not Found', { error: 'Not Found' });
      }
      response.headers.set('cache-control', 'no-store');
      response.headers.set('content-security-policy', "frame-ancestors 'none'; base-uri 'none'");
      response.headers.set('referrer-policy', 'no-referrer');
      return response;
    })
    .get('/index.html', ({ query }) => redirect(query.lang === 'en' ? '/?lang=en' : '/'))
    .get('/en.html', () => redirect('/?lang=en'))
    .get(
      '/',
      ({ query, status }) =>
        routes.get(query.lang === 'en' ? '/en.html' : '/')?.clone() ??
        status('Not Found', { error: 'Not Found' }),
    )
    .get(
      '/bundles/*',
      ({ path, status }) =>
        routes.get(path)?.clone() ?? status('Not Found', { error: 'Not Found' }),
    )
    .get('/assets/*', async ({ path, status }) => {
      const match = /^\/assets\/([a-z0-9-]+)\.jpg$/.exec(path);
      if (match) {
        const name = publicPhoto(match[1]!);
        const photo = name && (await photos.read(name));
        if (!photo) {
          return status('Not Found', { error: 'Not Found' });
        }
        return new Response(photo, {
          headers: {
            'Content-Type': 'image/jpeg',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'no-cache',
          },
        });
      }
      return routes.get(path)?.clone() ?? status('Not Found', { error: 'Not Found' });
    });
}
export type App = ReturnType<typeof createApp>;
