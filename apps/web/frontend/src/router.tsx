import { createRouter, type RouterHistory } from '@tanstack/react-router';
import type { Homepage } from '../../shared/homepage';
import { routeTree } from './routeTree.gen';

export function siteRouter({ history, homepage }: { history?: RouterHistory; homepage: Homepage }) {
  return createRouter({ routeTree, history, context: { homepage } });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof siteRouter>;
  }
}
