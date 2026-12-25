import { treaty } from '@elysiajs/eden';
import { queryOptions } from '@tanstack/react-query';
import type { AdminLibrary } from '#backend/routes/admin/controller.ts';

import { checkSession } from './connections';

export const pageSize = 12;
export type LibraryView = {
  tab: 'pages' | 'assets' | 'collections';
  page: number;
  archived: boolean;
};

export function thumbnailUrl(readableId: string) {
  return `/api/admin/assets/${encodeURIComponent(readableId)}/thumbnail`;
}

export function libraryOptions(view: LibraryView) {
  return queryOptions({
    queryKey: ['library', view],
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal, client }) => {
      const api = treaty<AdminLibrary>(window.location.origin, { fetch: { signal } }).api.admin;
      const pagination = { limit: pageSize, offset: (view.page - 1) * pageSize };
      const status = view.archived ? 'archived' : 'active';
      const response =
        view.tab === 'collections'
          ? await api.collections.get({ query: pagination })
          : await api[view.tab].get({ query: { ...pagination, status } });
      checkSession({ client, status: response.status });
      if (response.error) {
        throw new Error(`Could not load ${view.tab}.`);
      }
      return response.data;
    },
  });
}
