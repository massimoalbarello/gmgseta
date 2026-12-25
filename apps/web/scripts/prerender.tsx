import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { Suspense } from 'react';
import { renderToString } from 'react-dom/server';
import { copy } from '../frontend/src/content';
import { siteRouter } from '../frontend/src/router';

const template = await Bun.file('dist/public/index.html').text();
await Bun.write(
  'dist/public/admin.html',
  template
    .replace(
      '<title>GMG Seta</title>',
      '<meta name="robots" content="noindex"><title>MCP connections · GMG Seta</title>',
    )
    .replace('lang="it"', 'lang="en"'),
);
for (const language of ['it', 'en'] as const) {
  const router = siteRouter(createMemoryHistory({ initialEntries: [`/?lang=${language}`] }));
  await router.load();
  // Matches supplies the outer Suspense boundary in the browser only.
  const markup = renderToString(
    <Suspense>
      <RouterProvider router={router} />
    </Suspense>,
  );
  const html = template
    .replace('lang="it"', `lang="${language}"`)
    .replace('<title>GMG Seta</title>', `<title>${copy[language].title}</title>`)
    .replace('<div id="root"></div>', () => `<div id="root">${markup}</div>`);
  await Bun.write(language === 'it' ? 'dist/public/index.html' : 'dist/public/en.html', html);
}
