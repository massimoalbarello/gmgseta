import { type AnyElysia, Elysia, redirect } from 'elysia';
import type { FrontendAssetsServiceContract } from '#backend/services/frontend-assets/service.ts';
import type { HomepageReader } from '#backend/services/photos/homepage.ts';
import type { PhotoServiceContract } from '#backend/services/photos/service.ts';
import type { renderPage as render } from '#frontend/render.tsx';
import { displays } from '../../shared/homepage';

export function createApp({
  frontend,
  revision,
  photos,
  connections,
  homepage,
  renderPage,
}: {
  frontend: FrontendAssetsServiceContract;
  revision: string;
  photos: PhotoServiceContract;
  connections: AnyElysia;
  homepage: HomepageReader;
  renderPage: typeof render;
}) {
  const routes = frontend.routes();
  const template = routes.get('/')?.clone().text();
  const app = new Elysia()
    .get('/api/health', ({ set }) => {
      set.headers['cache-control'] = 'no-store';
      return { status: 'ok', revision };
    })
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
    .get('/api/favicon.png', async () => {
      const { logo } = await homepage.current();
      const image = logo && (await photos.read(logo.photo));
      if (!image) {
        return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
      }
      const size = 64;
      const icon = await new Bun.Image(await image.bytes()).resize(size, size).png().bytes();
      return new Response(new Uint8Array(icon), {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' },
      });
    })
    .get('/api/homepage', ({ set }) => {
      set.headers['cache-control'] = 'no-store';
      return homepage.current();
    })
    .get('/', async ({ query, status }) => {
      if (!template) {
        return status('Not Found', { error: 'Not Found' });
      }
      const language = query.lang === 'en' ? 'en' : 'it';
      const html = await renderPage({
        template: await template,
        language,
        homepage: await homepage.current(),
      });
      return new Response(html, {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
      });
    })
    .get(
      '/bundles/*',
      ({ path, status }) =>
        routes.get(path)?.clone() ?? status('Not Found', { error: 'Not Found' }),
    )
    .get('/assets/*', async ({ path, status }) => {
      const match = /^\/assets\/([a-z0-9-]+)\.jpg$/.exec(path);
      if (match) {
        const name = match[1]!;
        const photo =
          displays({ homepage: await homepage.current(), name }) && (await photos.read(name));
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
  // Context Use publishes its own client contract independently of the website.
  app.use(connections);
  return app;
}
export type App = ReturnType<typeof createApp>;
