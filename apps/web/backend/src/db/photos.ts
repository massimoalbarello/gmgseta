import { createSqliteDatabase } from 'context-assets/db/client.ts';
import { runMigrations } from 'context-assets/db/migrate.ts';
import { getMigrations } from 'context-assets/lib/assets.ts';

export async function openPhotoDatabase(dataFolder: string) {
  const db = await createSqliteDatabase({ dataFolder });
  try {
    const migrations = getMigrations();
    migrations.set(
      'gmg_photo_versions.sql',
      new Blob([
        `
 create table gmg_photo_version (
   sequence integer primary key,
   owner_id text not null,
   position text not null,
   readable_id text not null,
   published_at text not null,
   foreign key(owner_id, readable_id) references asset(owner_id, readable_id)
 );
 create index gmg_photo_position on gmg_photo_version(owner_id, position, sequence);
 `,
      ]),
    );
    await runMigrations({ db, migrations });
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}
