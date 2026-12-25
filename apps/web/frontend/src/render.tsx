import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { Suspense } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { copy, type Language } from '../../shared/content';
import type { Homepage } from '../../shared/homepage';
import { siteRouter } from './router';

export async function renderPage({
  template,
  language,
  homepage,
}: {
  template: string;
  language: Language;
  homepage: Homepage;
}) {
  const router = siteRouter({
    homepage,
    history: createMemoryHistory({ initialEntries: [`/?lang=${language}`] }),
  });
  await router.load();
  const markup = renderToString(
    <Suspense>
      <RouterProvider router={router} />
    </Suspense>,
  );
  // The client hydrates the same snapshot even if an editor publishes during navigation.
  const snapshot = JSON.stringify(homepage).replaceAll('<', '\\u003c');
  return template
    .replace('lang="it"', `lang="${language}"`)
    .replace('<title>GMG Seta</title>', () =>
      renderToStaticMarkup(
        <>
          <title>{copy[language].title}</title>
          <meta
            name="description"
            content={
              homepage.introductions.hero?.[language]?.text ?? copy[language].heroDescription
            }
          />
        </>,
      ),
    )
    .replace(
      '<div id="root"></div>',
      () =>
        `<div id="root">${markup}</div><script type="application/json" id="homepage">${snapshot}</script>`,
    );
}
