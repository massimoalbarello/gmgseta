import { join } from 'node:path';
import { encode } from 'jpeg-js';
import { originalPhotos } from '../shared/photos';

export function sampleJpeg(shade = 100) {
  const width = 16;
  const height = 16;
  const channels = 4;
  const data = Buffer.alloc(width * height * channels, shade);
  return encode({ width, height, data }).data;
}
export async function createFixtures(folder: string) {
  const bytes = sampleJpeg();
  for (const name of originalPhotos) {
    await Bun.write(join(folder, 'assets', `${name}.jpg`), bytes);
  }
}
