import { timingSafeEqual } from 'node:crypto';
import { Elysia, t } from 'elysia';
import { maxPhotoBytes, type PhotoServiceContract } from '#backend/services/photos/service.ts';
import { photoPosition } from '../../../../../shared/photos';

const minimumTokenLength = 32;
function authorized({ token, header }: { token?: string; header?: string }) {
  if (!token || token.length < minimumTokenLength || !header) {
    return false;
  }
  const actual = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${token}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function photoController({
  photos,
  token,
}: {
  photos: PhotoServiceContract;
  token?: string;
}) {
  return new Elysia({ prefix: '/api/photos' })
    .onBeforeHandle(({ request, set, status }) => {
      set.headers['cache-control'] = 'no-store';
      if (!authorized({ token, header: request.headers.get('authorization') ?? undefined })) {
        return status('Unauthorized', { error: 'Asset manager access required' });
      }
    })
    .get('/', () => photos.list())
    .post(
      '/:name',
      async ({ params, body, status }) => {
        const position = photoPosition(params.name);
        if (!position) {
          return status('Not Found', { error: 'Unknown photo' });
        }
        const saved = await photos.upload({ position, file: body.file });
        return saved ? { ok: true } : status('Bad Request', { error: 'Invalid image' });
      },
      { body: t.Object({ file: t.File({ maxSize: maxPhotoBytes }) }) },
    )
    .post(
      '/:name/restore',
      async ({ params, body, status }) => {
        const position = photoPosition(params.name);
        if (!position || !(await photos.restore({ position, version: body.version }))) {
          return status('Not Found', { error: 'Unknown version' });
        }
        return { ok: true };
      },
      { body: t.Object({ version: t.String({ pattern: '^[a-f0-9]{64}$' }) }) },
    );
}
