import type { SQL } from 'bun';
import { OWNER_USER_ID } from 'context-assets/lib/auth/owner-registration.ts';

export type Member = {
  collection: string;
  photo: string | null;
  fields: string | null;
};
export interface HomepageRepositoryContract {
  members(collections: string[]): Promise<Member[]>;
}

// Read the three collections together, including empty ones, from a single SQLite snapshot.
export class HomepageRepository implements HomepageRepositoryContract {
  private readonly db: SQL;
  constructor(db: SQL) {
    this.db = db;
  }
  async members(collections: string[]): Promise<Member[]> {
    return await this.db<Member[]>`
      select c.readable_id as collection, a.readable_id as photo,
             json_extract(a.collections, '$.' || c.readable_id) as fields
      from collections c
      left join asset a on a.owner_id=c.owner_id
        and a.archived_at is null and a.media_type='image/jpeg'
        and json_type(a.collections, '$.' || c.readable_id)='object'
      where c.owner_id=${OWNER_USER_ID}
        and c.readable_id in (select value from json_each(${JSON.stringify(collections)}))
      order by a.created_at desc, a.id desc
    `;
  }
}
