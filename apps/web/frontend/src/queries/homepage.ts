import { treaty } from '@elysiajs/eden';
import { QueryClient, queryOptions } from '@tanstack/react-query';
import type { App } from '#backend/app.ts';
import type { Homepage } from '../../../shared/homepage';

const homepageOptions = queryOptions({
  queryKey: ['homepage'],
  queryFn: async (): Promise<Homepage> => {
    const response = await treaty<App>(window.location.origin).api.homepage.get();
    if (response.error) {
      throw new Error('Unable to load the homepage.');
    }
    return response.data;
  },
});

export function loadHomepage() {
  return new QueryClient().fetchQuery(homepageOptions);
}
