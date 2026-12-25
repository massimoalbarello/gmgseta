import { RouterProvider } from '@tanstack/react-router';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { siteRouter } from './router';
import './styles.css';

const root = document.getElementById('root')!;
const router = siteRouter();
await router.load();
const site = <RouterProvider router={router} />;
if (root.hasChildNodes()) {
  hydrateRoot(root, site);
} else {
  createRoot(root).render(site);
}
