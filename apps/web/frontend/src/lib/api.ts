import { treaty } from '@elysiajs/eden';
import type { App } from '#backend/app.ts';

export function managerApi(token: string) {
  return treaty<App>(window.location.origin, { headers: { authorization: `Bearer ${token}` } }).api
    .photos;
}
