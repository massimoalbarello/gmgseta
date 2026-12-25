import { queryOptions } from '@tanstack/react-query';
import type { Photo } from '../../../shared/photos';
import { managerApi } from '../lib/api';

export const libraryKey = ['photography'] as const;
export function libraryOptions(token: string) {
  // Each sign-in creates its own QueryClient. Never cache a bearer token in a key.
  // eslint-disable-next-line @tanstack/query/exhaustive-deps
  return queryOptions({
    queryKey: libraryKey,
    retry: false,
    queryFn: async () => {
      const response = await managerApi(token).get();
      if (response.error) {
        throw new Error('Access denied or the library is unavailable. Check your access token.');
      }
      return response.data;
    },
  });
}
type Change = { position: Photo } & ({ file: File } | { version: string });
export function publishPhoto(token: string) {
  return async (change: Change) => {
    const endpoint = managerApi(token)({ name: change.position });
    const result =
      'file' in change
        ? await endpoint.post({ file: change.file })
        : await endpoint.restore.post({ version: change.version });
    if (result.error) {
      throw new Error('Could not publish the image. Check your access and the file size.');
    }
  };
}
