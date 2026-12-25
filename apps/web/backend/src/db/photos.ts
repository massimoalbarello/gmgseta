import { createSqliteDatabase } from 'context-assets/db/client.ts';
import { runMigrations } from 'context-assets/db/migrate.ts';

export async function openPhotoDatabase(dataFolder: string) {
  const db = await createSqliteDatabase({ dataFolder });
  try {
    await runMigrations({ db });
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}
