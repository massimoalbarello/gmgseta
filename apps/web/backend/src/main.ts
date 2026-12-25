import { join, resolve } from 'node:path';
import { createApp } from '#backend/app.ts';
import { openPhotoDatabase } from '#backend/db/photos.ts';
import { DEFAULT_BACKEND_PORT } from '#backend/lib/runtime-config.ts';
import { FrontendAssetsRepository } from '#backend/repositories/frontend-assets/repository.ts';
import { PhotoRepository } from '#backend/repositories/photos/repository.ts';
import { FrontendAssetsService } from '#backend/services/frontend-assets/service.ts';
import { maxPhotoBytes, PhotoService } from '#backend/services/photos/service.ts';

declare const BUILD_REVISION: string;
const data = process.env.NIBRUN_HOSTNAME ? '/app/data' : resolve(process.env.DATA_FOLDER || 'data');
const dataFolder = join(data, 'gmg-photos');
const db = await openPhotoDatabase(dataFolder);
const multipartOverhead = 65536;
try {
  const app = createApp({
    frontend: new FrontendAssetsService(new FrontendAssetsRepository()),
    revision: typeof BUILD_REVISION === 'undefined' ? 'development' : BUILD_REVISION,
    photos: new PhotoService(
      new PhotoRepository({ db, dataFolder, ownerId: 'gmgseta', source: join(data, 'assets') }),
    ),
    token: process.env.ASSET_MANAGER_TOKEN,
  }).listen({
    port: Number(process.env.PORT ?? DEFAULT_BACKEND_PORT),
    hostname: '0.0.0.0',
    maxRequestBodySize: maxPhotoBytes + multipartOverhead,
  });
  console.log(`Application listening on http://0.0.0.0:${app.server!.port}`);
  let stopping = false;
  const stop = async () => {
    if (stopping) {
      return;
    }
    stopping = true;
    await app.stop();
    await db.close();
  };
  process.once('SIGTERM', () => void stop());
  process.once('SIGINT', () => void stop());
} catch (error) {
  await db.close();
  throw error;
}
