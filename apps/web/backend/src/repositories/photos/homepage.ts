import type { SQL } from 'bun';
import { OWNER_USER_ID } from 'context-assets/lib/auth/owner-registration.ts';

export type Member = {
  collection: string;
  photo: string | null;
  fields: string | null;
  title: string | null;
  excerpt: string | null;
};
export interface HomepageRepositoryContract {
  members(collections: string[]): Promise<Member[]>;
}

// Keep empty collections visible. Only an explicitly placed introduction can
// contribute page text. Never retrieve Markdown, links, revisions or private IDs.
export class HomepageRepository implements HomepageRepositoryContract {
  private readonly db: SQL;
  constructor(db: SQL) {
    this.db = db;
  }
  async members(collections: string[]): Promise<Member[]> {
    return await this.db<Member[]>`
      with website as (
        select owner_id, readable_id, '$.' || readable_id as path
        from collections
        where owner_id=${OWNER_USER_ID}
          and readable_id in (select value from json_each(${JSON.stringify(collections)}))
      ), members as (
        select c.readable_id as collection, a.readable_id as photo,
               json_extract(a.collections, c.path) as fields,
               null as title, null as excerpt, a.created_at as created, a.id as id
        from website c
        left join asset a on a.owner_id=c.owner_id
          and a.archived_at is null and a.media_type='image/jpeg'
          and json_type(a.collections, c.path)='object'
        union all
        select c.readable_id, null, json_extract(p.collections,c.path),
               r.title,r.excerpt,p.created_at,p.id
        from website c
        join knowledge_page p on p.owner_id=c.owner_id and p.archived_at is null
          and json_extract(p.collections,c.path || '.role')='intro'
          and json_extract(p.collections,c.path || '.language') in ('it','en')
        join knowledge_page_revision r on r.owner_id=p.owner_id and r.page_id=p.id
          and r.id=p.current_revision_id
      )
      select collection,photo,fields,title,excerpt from members order by created desc,id desc
    `;
  }
}
