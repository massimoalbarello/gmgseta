import { join, resolve } from 'node:path';
import { loadAuthSecret } from 'context-assets/lib/auth/auth-secret.ts';
import { createAuth } from 'context-assets/lib/auth/better-auth.ts';
import { fetchClientMetadataResource } from 'context-assets/lib/auth/client-metadata-resource.ts';
import { createOwnerAuth } from 'context-assets/lib/auth/owner-auth.ts';
import { createLocalStorage } from 'context-assets/lib/storage/client.ts';
import { AssetsRepository } from 'context-assets/repositories/assets/repository.ts';
import { McpClientAuthorizationsRepository } from 'context-assets/repositories/mcp-client-authorizations/repository.ts';
import { OwnerRegistrationRepository } from 'context-assets/repositories/owner-registration/repository.ts';
import { McpClientAuthorizationsService } from 'context-assets/services/mcp-client-authorizations/service.ts';
import { OwnerRegistrationService } from 'context-assets/services/owner-registration/service.ts';
import { createApp } from '#backend/app.ts';
import { openPhotoDatabase } from '#backend/db/photos.ts';
import { DEFAULT_BACKEND_PORT, DEFAULT_FRONTEND_PORT } from '#backend/lib/runtime-config.ts';
import { FrontendAssetsRepository } from '#backend/repositories/frontend-assets/repository.ts';
import { PhotoRepository } from '#backend/repositories/photos/repository.ts';
import { connections } from '#backend/routes/mcp/controller.ts';
import { FrontendAssetsService } from '#backend/services/frontend-assets/service.ts';
import { maxPhotoBytes, PhotoAssets } from '#backend/services/photos/assets.ts';
import { PhotoService } from '#backend/services/photos/service.ts';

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
  const assetsService = new PhotoAssets({
    assets: new AssetsRepository(db),
    storage: createLocalStorage({ dataFolder }),
  });
  const photos = new PhotoService(
    new PhotoRepository({ db, assets: assetsService, source: join(data, 'assets') }),
  );
  const ownerRegistrationService = new OwnerRegistrationService(
    new OwnerRegistrationRepository(db),
  );
  const clientAuthorizationsService = new McpClientAuthorizationsService({
    clientAuthorizations: new McpClientAuthorizationsRepository(db),
    onApproved: () => photos.importSitePhotos(),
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
  });
  resources.defer(mcp.close);
  const app = createApp({
    frontend: new FrontendAssetsService(new FrontendAssetsRepository()),
    revision: typeof BUILD_REVISION === 'undefined' ? 'development' : BUILD_REVISION,
    photos,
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
