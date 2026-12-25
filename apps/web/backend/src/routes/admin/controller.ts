import type { Auth } from 'context-assets/lib/auth/better-auth.ts';
import { createAuthPlugin } from 'context-assets/lib/auth/plugin.ts';
import { ErrorResponseSchema } from 'context-assets/lib/errors.ts';
import { AssetListSchema, AssetParamsSchema } from 'context-assets/routes/api/assets/model.ts';
import { assetSummaryResponse } from 'context-assets/routes/api/assets/summary-model.ts';
import {
  CollectionList,
  CollectionParams,
  CollectionResults,
} from 'context-assets/routes/api/collections/model.ts';
import { MAX_LIST_LIMIT } from 'context-assets/routes/api/model.ts';
import {
  KnowledgePageListSchema,
  pageSummaryResponse,
} from 'context-assets/routes/api/pages/model.ts';
import { ResourceStatusSchema } from 'context-assets/routes/api/resource-archiving/state-model.ts';
import type { AssetsServiceContract } from 'context-assets/services/assets/service.ts';
import type { CollectionsServiceContract } from 'context-assets/services/collections/service.ts';
import type { KnowledgePagesServiceContract } from 'context-assets/services/knowledge-pages/service.ts';
import { Elysia, t } from 'elysia';
import { maxPixels } from '#backend/services/photos/assets.ts';

const pagination = {
  limit: t.Integer({ minimum: 1, maximum: MAX_LIST_LIMIT }),
  offset: t.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
};
const resourceQuery = t.Object({ ...pagination, status: ResourceStatusSchema });
const thumbnailSize = 480;

export function adminLibrary({
  auth,
  assetsService,
  pagesService,
  collectionsService,
}: {
  auth: Auth;
  assetsService: AssetsServiceContract;
  pagesService: KnowledgePagesServiceContract;
  collectionsService: CollectionsServiceContract;
}) {
  return new Elysia({ prefix: '/api/admin' })
    .use(createAuthPlugin({ auth }))
    .guard({ auth: true })
    .onBeforeHandle(({ set }) => {
      set.headers['cache-control'] = 'private, no-store';
    })
    .get(
      '/pages',
      async ({ user, query }) => {
        const { limit, offset, status } = query;
        const page = await pagesService.list({ ownerId: user.id, limit, offset, status });
        return { ...page, items: page.items.map(pageSummaryResponse) };
      },
      { query: resourceQuery, response: KnowledgePageListSchema },
    )
    .get(
      '/assets',
      async ({ user, query }) => {
        const { limit, offset, status } = query;
        const page = await assetsService.list({ ownerId: user.id, limit, offset, status });
        return { ...page, items: page.items.map(assetSummaryResponse) };
      },
      { query: resourceQuery, response: AssetListSchema },
    )
    .get(
      '/assets/:assetReadableId/thumbnail',
      async ({ user, params, status }) => {
        const image = await assetsService.content({
          ownerId: user.id,
          readableId: params.assetReadableId,
          includeArchived: true,
        });
        if (image?.asset.mediaType !== 'image/jpeg') {
          return status('Not Found', { error: 'Photo not found' });
        }
        const thumbnail = await new Bun.Image(await image.blob.bytes(), { maxPixels })
          .resize(thumbnailSize, thumbnailSize, { fit: 'inside', withoutEnlargement: true })
          .jpeg()
          .bytes();
        return new Response(new Uint8Array(thumbnail), {
          headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff' },
        });
      },
      { params: AssetParamsSchema },
    )
    .get(
      '/collections',
      ({ user, query }) =>
        collectionsService.list({ ownerId: user.id, limit: query.limit, offset: query.offset }),
      { query: t.Object(pagination), response: CollectionList },
    )
    .get(
      '/collections/:collectionReadableId/members',
      async ({ user, params, query, status }) => {
        const result = await collectionsService.query({
          ownerId: user.id,
          readableId: params.collectionReadableId,
          limit: query.limit,
          offset: query.offset,
        });
        if (result.state === 'not_found') {
          return status('Not Found', { error: 'Collection not found' });
        }
        if (result.state === 'invalid_query') {
          return status('Bad Request', { error: result.message });
        }
        return result.page;
      },
      {
        params: CollectionParams,
        query: t.Object(pagination),
        response: { 200: CollectionResults, 400: ErrorResponseSchema, 404: ErrorResponseSchema },
      },
    );
}

export type AdminLibrary = ReturnType<typeof adminLibrary>;
