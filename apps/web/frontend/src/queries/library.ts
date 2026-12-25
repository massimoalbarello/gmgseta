import { treaty } from '@elysiajs/eden';
import { queryOptions } from '@tanstack/react-query';
import type { AdminLibrary } from '#backend/routes/admin/controller.ts';
import { checkSession } from './connections';

export const pageSize = 12;
export type ResourceView = {
  tab: 'pages' | 'assets';
  page: number;
  archived: boolean;
};

export function thumbnailUrl(readableId: string) {
  return `/api/admin/assets/${encodeURIComponent(readableId)}/thumbnail`;
}

function api(signal: AbortSignal) {
  return treaty<AdminLibrary>(window.location.origin, { fetch: { signal }, parseDate: false }).api
    .admin;
}

function pagination(page: number) {
  return { limit: pageSize, offset: (page - 1) * pageSize };
}

const libraryKey = ['library'] as const;
const collectionKey = [...libraryKey, 'collections'] as const;

export function libraryOptions(view: ResourceView) {
  return queryOptions({
    queryKey: [...libraryKey, view],
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal, client }) => {
      const status = view.archived ? 'archived' : 'active';
      const response = await api(signal)[view.tab].get({
        query: { ...pagination(view.page), status },
      });
      checkSession({ client, status: response.status });
      if (response.error) {
        throw new Error(`Could not load ${view.tab}.`);
      }
      return response.data;
    },
  });
}

export function collectionsOptions(page: number) {
  return queryOptions({
    queryKey: [...collectionKey, page],
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal, client }) => {
      const response = await api(signal).collections.get({ query: pagination(page) });
      checkSession({ client, status: response.status });
      if (response.error) {
        throw new Error('Could not load collections.');
      }
      return response.data;
    },
  });
}

export function membersOptions({ collection, page }: { collection: string; page: number }) {
  return queryOptions({
    queryKey: [...collectionKey, collection, 'members', page],
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal, client }) => {
      const response = await api(signal)
        .collections({ collectionReadableId: collection })
        .members.get({ query: pagination(page) });
      checkSession({ client, status: response.status });
      if (response.error) {
        throw new Error('Could not load collection members.');
      }
      return response.data;
    },
  });
}
