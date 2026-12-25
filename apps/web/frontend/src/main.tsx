import { RouterProvider } from '@tanstack/react-router';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { Homepage } from '../../shared/homepage';
import { siteRouter } from './router';
import './styles.css';

const root = document.getElementById('root')!;
const snapshot = document.getElementById('homepage')?.textContent;
const homepage: Homepage = snapshot
  ? JSON.parse(snapshot)
  : await (await import('./queries/homepage')).loadHomepage();
const router = siteRouter({ homepage });
await router.load();
const site = <RouterProvider router={router} />;
if (root.hasChildNodes()) {
  hydrateRoot(root, site);
} else {
  createRoot(root).render(site);
}
