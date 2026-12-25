import { useQuery } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { type LibraryView, libraryOptions, pageSize, thumbnailUrl } from './queries/library';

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
type View = LibraryView | { tab: 'connections' };
const root = createRootRouteWithContext<{ connections: ReactNode }>()();
const admin = createRoute({
  getParentRoute: () => root,
  path: '/admin',
  validateSearch: ({ tab, page, archived }: Record<string, unknown>): View => {
    if (tab === 'connections') {
      return { tab };
    }
    const selected = tab === 'assets' || tab === 'collections' ? tab : 'pages';
    return {
      tab: selected,
      page:
        typeof page === 'number' &&
        page > 0 &&
        Number.isSafeInteger(page) &&
        Number.isSafeInteger(page * pageSize)
          ? page
          : 1,
      archived: selected !== 'collections' && archived === true,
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
      ) : (
        <Library view={view} />
      )}
    </>
  );
}

function rangeLabel({ view, count, total }: { view: LibraryView; count: number; total: number }) {
  if (!count) {
    return `No ${view.archived ? 'archived ' : ''}${view.tab}${view.page === 1 ? '' : ' on this page'}.`;
  }
  const offset = (view.page - 1) * pageSize;
  return `${offset + 1}–${offset + count} of ${total}`;
}

function Library({ view }: { view: LibraryView }) {
  const result = useQuery(libraryOptions(view));
  const { data } = result;
  const { tab, archived } = view;
  return (
    <section aria-label={tabs[tab]} className="library">
      <div className="library-tools">
        <p role="status">
          {result.isPending && `Loading ${tab}…`}
          {data && rangeLabel({ view, count: data.items.length, total: data.total })}
        </p>
        {tab !== 'collections' && (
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
        )}
      </div>
      {result.error && (
        <p role="alert">
          {result.error.message}{' '}
          <button type="button" className="minor" onClick={() => void result.refetch()}>
            Retry
          </button>
        </p>
      )}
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
                    <p>{'excerpt' in item ? item.excerpt : item.description}</p>
                  </div>
                  <span>
                    {'memberCount' in item
                      ? `${item.memberCount} ${item.memberCount === 1 ? 'member' : 'members'}`
                      : `Updated ${new Date(item.updatedAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}`}
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {data && (
        <Pagination view={view} hasNext={data.nextOffset !== null} empty={!data.items.length} />
      )}
    </section>
  );
}

function Pagination({
  view,
  hasNext,
  empty,
}: {
  view: LibraryView;
  hasNext: boolean;
  empty: boolean;
}) {
  const { page } = view;
  if (page === 1 && !hasNext) {
    return null;
  }
  return (
    <nav className="pagination" aria-label="Pagination">
      {page > 1 && (
        <AdminLink search={{ ...view, page: empty ? 1 : page - 1 }}>
          {empty ? 'First page' : 'Previous'}
        </AdminLink>
      )}
      <span>Page {page}</span>
      {hasNext && <AdminLink search={{ ...view, page: page + 1 }}>Next</AdminLink>}
    </nav>
  );
}
