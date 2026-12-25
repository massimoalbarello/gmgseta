import type { Collection } from '@context-use/context-use/client';
import { useQuery } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { CollectionTable } from './collection-table';
import {
  collectionsOptions,
  libraryOptions,
  membersOptions,
  pageSize,
  type ResourceView,
  thumbnailUrl,
} from './queries/library';

const fileSize = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const bytesPerKB = 1024;
function formatSize(bytes: number) {
  const kb = bytes / bytesPerKB;
  return kb < bytesPerKB ? `${fileSize.format(kb)} KB` : `${fileSize.format(kb / bytesPerKB)} MB`;
}

const tabs = {
  pages: 'Pages',
  assets: 'Assets',
  collections: 'Collections',
  connections: 'Connections',
};
type CollectionsView = {
  tab: 'collections';
  page: number;
  collection?: string;
  memberPage?: number;
};
type View = ResourceView | CollectionsView | { tab: 'connections' };

function pageNumber(value: unknown) {
  return typeof value === 'number' &&
    value > 0 &&
    Number.isSafeInteger(value) &&
    Number.isSafeInteger(value * pageSize)
    ? value
    : 1;
}

const root = createRootRouteWithContext<{ connections: ReactNode }>()();
const admin = createRoute({
  getParentRoute: () => root,
  path: '/admin',
  validateSearch: ({
    tab,
    page,
    archived,
    collection,
    memberPage,
  }: Record<string, unknown>): View => {
    if (tab === 'connections') {
      return { tab };
    }
    if (tab === 'collections') {
      return {
        tab,
        page: pageNumber(page),
        collection: typeof collection === 'string' ? collection : undefined,
        memberPage: pageNumber(memberPage),
      };
    }
    return {
      tab: tab === 'assets' ? tab : 'pages',
      page: pageNumber(page),
      archived: archived === true,
    };
  },
  component: Workspace,
});
const routeTree = root.addChildren([admin]);
function workspaceRouter(connections: ReactNode) {
  return createRouter({ routeTree, context: { connections } });
}
type AdminRouter = ReturnType<typeof workspaceRouter>;
const AdminLink = admin.Link<AdminRouter>;

export function AdminWorkspace({ connections }: { connections: ReactNode }) {
  const [router] = useState(() => workspaceRouter(connections));
  return <RouterProvider router={router} context={{ connections }} />;
}

function Workspace() {
  const view = admin.useSearch<AdminRouter>();
  const { connections } = admin.useRouteContext<AdminRouter>();
  return (
    <>
      <h1>Website library</h1>
      <nav className="admin-tabs" aria-label="Dashboard">
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map((key) => (
          <AdminLink
            key={key}
            search={{ tab: key, page: 1, archived: false }}
            aria-current={view.tab === key ? 'page' : undefined}
          >
            {tabs[key]}
          </AdminLink>
        ))}
      </nav>
      {view.tab === 'connections' ? (
        <div className="connections">{connections}</div>
      ) : view.tab === 'collections' ? (
        <Collections view={view} />
      ) : (
        <Library view={view} />
      )}
    </>
  );
}

type Results = { items: unknown[]; total: number; nextOffset: number | null };

function rangeLabel({ page, data, name }: { page: number; data: Results; name: string }) {
  if (!data.items.length) {
    return `No ${name}${page === 1 ? '' : ' on this page'}.`;
  }
  const offset = (page - 1) * pageSize;
  return `${offset + 1}–${offset + data.items.length} of ${data.total}`;
}

function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <p role="alert">
      {error.message}{' '}
      <button type="button" className="minor" onClick={retry}>
        Retry
      </button>
    </p>
  );
}

function Library({ view }: { view: ResourceView }) {
  const result = useQuery(libraryOptions(view));
  const { data } = result;
  const { tab, archived } = view;
  return (
    <section aria-label={tabs[tab]} className="library">
      <div className="library-tools">
        <p role="status">
          {result.isPending && `Loading ${tab}…`}
          {data && rangeLabel({ page: view.page, data, name: archived ? `archived ${tab}` : tab })}
        </p>
        <nav aria-label="Status">
          <AdminLink
            search={{ tab, page: 1, archived: false }}
            aria-current={!archived ? 'page' : undefined}
          >
            Active
          </AdminLink>
          <AdminLink
            search={{ tab, page: 1, archived: true }}
            aria-current={archived ? 'page' : undefined}
          >
            Archived
          </AdminLink>
        </nav>
      </div>
      {result.error && <LoadError error={result.error} retry={() => void result.refetch()} />}
      {data && data.items.length > 0 && (
        <ul className={tab === 'assets' ? 'admin-photos' : 'admin-rows'}>
          {data.items.map((item) => (
            <li key={item.readableId}>
              {'name' in item ? (
                <>
                  <img src={thumbnailUrl(item.readableId)} loading="lazy" alt="" />
                  <strong>{item.name}</strong>
                  <p>
                    {item.extension?.toUpperCase() ?? item.mediaType} · {formatSize(item.sizeBytes)}
                  </p>
                </>
              ) : (
                <>
                  <div>
                    <h2>{item.title}</h2>
                    <p>{item.excerpt}</p>
                  </div>
                  <span>
                    Updated{' '}
                    {new Date(item.updatedAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {data && (
        <Pagination
          data={data}
          page={view.page}
          label={tabs[view.tab]}
          search={(page) => ({ ...view, page })}
        />
      )}
    </section>
  );
}

function Collections({ view }: { view: CollectionsView }) {
  const result = useQuery(collectionsOptions(view.page));
  if (result.isPending) {
    return <p role="status">Loading collections…</p>;
  }
  if (result.error) {
    return <LoadError error={result.error} retry={() => void result.refetch()} />;
  }
  const { data } = result;
  const selected = view.collection
    ? data.items.find((item) => item.readableId === view.collection)
    : data.items[0];
  return (
    <section className="library" aria-label="Collections">
      {data.items.length > 0 && (
        <nav className="collection-picker" aria-label="Choose a collection">
          {data.items.map((item) => (
            <AdminLink
              key={item.readableId}
              search={{
                tab: 'collections',
                page: view.page,
                collection: item.readableId,
                memberPage: 1,
              }}
              aria-current={item === selected ? 'page' : undefined}
            >
              {item.title} <span>{item.memberCount}</span>
            </AdminLink>
          ))}
        </nav>
      )}
      <Pagination
        data={data}
        page={view.page}
        label="Collections"
        search={(page) => ({ tab: 'collections', page })}
      />
      {selected ? (
        <Members key={selected.readableId} collection={selected} view={view} />
      ) : (
        <p role="status">
          {data.items.length
            ? 'Choose a collection on this page.'
            : rangeLabel({ page: view.page, data, name: 'collections' })}
        </p>
      )}
    </section>
  );
}

function Members({ collection, view }: { collection: Collection; view: CollectionsView }) {
  const page = view.memberPage ?? 1;
  const result = useQuery(membersOptions({ collection: collection.readableId, page }));
  const { data } = result;
  return (
    <>
      <div className="collection-heading">
        <h2>{collection.title}</h2>
        <p role="status">
          {result.isPending && 'Loading members…'}
          {data && rangeLabel({ page, data, name: 'members' })}
        </p>
      </div>
      {collection.description && <p className="collection-description">{collection.description}</p>}
      {result.error && <LoadError error={result.error} retry={() => void result.refetch()} />}
      {data && (
        <>
          <CollectionTable collection={collection} members={data.items} />
          <Pagination
            data={data}
            page={page}
            label="Members"
            search={(memberPage) => ({ ...view, collection: collection.readableId, memberPage })}
          />
        </>
      )}
    </>
  );
}

function Pagination({
  data,
  page,
  label,
  search,
}: {
  data: Results;
  page: number;
  label: string;
  search: (page: number) => ResourceView | CollectionsView;
}) {
  if (page === 1 && data.nextOffset === null) {
    return null;
  }
  const empty = !data.items.length;
  return (
    <nav className="pagination" aria-label={`${label} pagination`}>
      {page > 1 && (
        <AdminLink search={search(empty ? 1 : page - 1)}>
          {empty ? 'First page' : 'Previous'}
        </AdminLink>
      )}
      <span>Page {page}</span>
      {data.nextOffset !== null && <AdminLink search={search(page + 1)}>Next</AdminLink>}
    </nav>
  );
}
