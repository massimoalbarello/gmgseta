import { Elysia, redirect } from 'elysia';
import { photoController } from '#backend/routes/api/photos/controller.ts';
import type { FrontendAssetsServiceContract } from '#backend/services/frontend-assets/service.ts';
import type { PhotoServiceContract } from '#backend/services/photos/service.ts';
import { photoPosition } from '../../shared/photos';

export function createApp({
  frontend,
  revision,
  photos,
  token,
}: {
  frontend: FrontendAssetsServiceContract;
  revision: string;
  photos: PhotoServiceContract;
  token?: string;
}) {
  const routes = frontend.routes();
  return new Elysia()
    .get('/api/health', ({ set }) => {
      set.headers['cache-control'] = 'no-store';
      return { status: 'ok', revision };
    })
    .use(photoController({ photos, token }))
    .get('/index.html', ({ query }) => redirect(query.lang === 'en' ? '/?lang=en' : '/'))
    .get('/en.html', () => redirect('/?lang=en'))
    .get('/manage.html', () => redirect('/manage'))
    .get(
      '/manage',
      ({ status }) =>
        routes.get('/manage.html')?.clone() ?? status('Not Found', { error: 'Not Found' }),
    )
    .get('/*', async ({ path, query, status }) => {
      const match = /^\/assets\/([a-z0-9-]+)\.jpg$/.exec(path);
      if (match) {
        const position = photoPosition(match[1]!);
        const photo = position && (await photos.read(position));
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
      const file = path === '/' && query.lang === 'en' ? '/en.html' : path;
      return routes.get(file)?.clone() ?? status('Not Found', { error: 'Not Found' });
    });
}
export type App = ReturnType<typeof createApp>;
