import { join, resolve } from 'node:path';
import { createSqliteReader } from 'context-assets/db/client.ts';
import { loadAuthSecret } from 'context-assets/lib/auth/auth-secret.ts';
import { createAuth } from 'context-assets/lib/auth/better-auth.ts';
import { fetchClientMetadataResource } from 'context-assets/lib/auth/client-metadata-resource.ts';
import { createOwnerAuth } from 'context-assets/lib/auth/owner-auth.ts';
import { createLocalStorage } from 'context-assets/lib/storage/client.ts';
import { AssetsRepository } from 'context-assets/repositories/assets/repository.ts';
import { CollectionsRepository } from 'context-assets/repositories/collections/repository.ts';
import { KnowledgePagesRepository } from 'context-assets/repositories/knowledge-pages/repository.ts';
import { McpClientAuthorizationsRepository } from 'context-assets/repositories/mcp-client-authorizations/repository.ts';
import { OwnerRegistrationRepository } from 'context-assets/repositories/owner-registration/repository.ts';
import { CollectionsService } from 'context-assets/services/collections/service.ts';
import { KnowledgePagesService } from 'context-assets/services/knowledge-pages/service.ts';
import { McpClientAuthorizationsService } from 'context-assets/services/mcp-client-authorizations/service.ts';
import { OwnerRegistrationService } from 'context-assets/services/owner-registration/service.ts';
import { createApp } from '#backend/app.ts';
import { openPhotoDatabase } from '#backend/db/photos.ts';
import { DEFAULT_BACKEND_PORT, DEFAULT_FRONTEND_PORT } from '#backend/lib/runtime-config.ts';
import { FrontendAssetsRepository } from '#backend/repositories/frontend-assets/repository.ts';
import { HomepageRepository } from '#backend/repositories/photos/homepage.ts';
import { recoverSitePhotos } from '#backend/repositories/photos/recovery.ts';
import { PhotoRepository } from '#backend/repositories/photos/repository.ts';
import { connections } from '#backend/routes/mcp/controller.ts';
import { FrontendAssetsService } from '#backend/services/frontend-assets/service.ts';
import { maxPhotoBytes, PhotoAssets } from '#backend/services/photos/assets.ts';
import { HomepageService } from '#backend/services/photos/homepage.ts';
import { PhotoService } from '#backend/services/photos/service.ts';
import { renderPage } from '#frontend/render.tsx';

declare const BUILD_REVISION: string;
const nibrunHostname = process.env.NIBRUN_HOSTNAME;
const data = nibrunHostname ? '/app/data' : resolve(process.env.DATA_FOLDER || 'data');
const dataFolder = join(data, 'gmg-photos');
const port = Number(process.env.PORT ?? DEFAULT_BACKEND_PORT);
const publicPort =
  typeof BUILD_REVISION === 'undefined'
    ? (process.env.FRONTEND_PORT ?? DEFAULT_FRONTEND_PORT)
    : port;
const baseUrl = new URL(
  nibrunHostname ? `https://${nibrunHostname}` : `http://localhost:${publicPort}`,
);
const resources = new AsyncDisposableStack();
try {
  const db = await openPhotoDatabase(dataFolder);
  resources.defer(() => db.close());
  const storage = createLocalStorage({ dataFolder });
  const pagesService = new KnowledgePagesService({
    pages: new KnowledgePagesRepository(db),
    storage,
  });
  const assets = new AssetsRepository(db);
  await recoverSitePhotos({ assets, storage });
  const assetsService = new PhotoAssets({ assets, storage });
  const photos = new PhotoService(
    new PhotoRepository({ db, assets: assetsService, source: join(data, 'assets') }),
  );
  const collectionsService = new CollectionsService(new CollectionsRepository(db));
  // Keep public reads isolated from in-flight Context Use writes.
  const reader = createSqliteReader({ dataFolder });
  resources.defer(() => reader.close());
  const homepage = new HomepageService({
    repository: new HomepageRepository(reader),
    collections: collectionsService,
  });
  const ownerRegistrationService = new OwnerRegistrationService(
    new OwnerRegistrationRepository(db),
  );
  const clientAuthorizationsService = new McpClientAuthorizationsService({
    clientAuthorizations: new McpClientAuthorizationsRepository(db),
    onApproved: async (ownerId) => {
      await photos.importSitePhotos();
      await homepage.initialize(ownerId);
    },
  });
  const secret = await loadAuthSecret({ dataFolder, environmentSecret: undefined });
  const auth = createOwnerAuth(
    createAuth({
      authPages: { login: '/admin', consent: '/admin' },
      database: db,
      baseUrl,
      nibrunHostname,
      secret: secret.value,
      fetchClientMetadataResource,
      getMcpAuthorizationId: async (input) =>
        (await clientAuthorizationsService.authenticate(input))?.clientAuthorizationId ?? null,
    }),
  );
  const mcp = connections({
    auth,
    baseUrl,
    setupCode: process.env.ADMIN_SETUP_CODE,
    ownerRegistrationService,
    clientAuthorizationsService,
    assetsService,
    pagesService,
    collectionsService,
  });
  resources.defer(mcp.close);
  const app = createApp({
    frontend: new FrontendAssetsService(new FrontendAssetsRepository()),
    revision: typeof BUILD_REVISION === 'undefined' ? 'development' : BUILD_REVISION,
    photos,
    homepage,
    renderPage,
    connections: mcp.routes,
  }).listen({ port, hostname: '0.0.0.0', maxRequestBodySize: maxPhotoBytes });
  console.log(`Application listening on http://0.0.0.0:${app.server!.port}`);
  let stopping = false;
  const stop = async () => {
    if (stopping) {
      return;
    }
    stopping = true;
    await app.stop();
    await resources.disposeAsync();
  };
  process.once('SIGTERM', () => void stop());
  process.once('SIGINT', () => void stop());
} catch (error) {
  await resources.disposeAsync();
  throw error;
}
