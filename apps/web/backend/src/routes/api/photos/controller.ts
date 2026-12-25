import { timingSafeEqual } from 'node:crypto';
import { Elysia, t } from 'elysia';
import { maxPhotoBytes, type PhotoServiceContract } from '#backend/services/photos/service.ts';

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
    .get('/', ({ query }) => photos.list(query.offset ?? 0), {
      query: t.Object({ offset: t.Optional(t.Integer({ minimum: 0 })) }),
    })
    .post(
      '/:name',
      async ({ params, body, status }) => {
        const result = await photos.upload({ name: params.name, file: body.file });
        if (result === 'conflict') {
          return status('Conflict', { error: 'Choose a new photo name' });
        }
        if (result === 'invalid') {
          return status('Bad Request', { error: 'Invalid image' });
        }
        return { name: params.name };
      },
      {
        params: t.Object({
          name: t.String({ pattern: '^[a-z0-9]+(-[a-z0-9]+)*$', maxLength: 120 }),
        }),
        body: t.Object({ file: t.File({ maxSize: maxPhotoBytes }) }),
      },
    );
}
