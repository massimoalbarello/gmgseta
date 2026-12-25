import { createRootRoute, Link, Outlet } from '@tanstack/react-router';
export const Route = createRootRoute({
  component: Outlet,
  errorComponent: ({ reset }) => (
    <main>
      <p>Could not load this page.</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </main>
  ),
  notFoundComponent: () => (
    <main>
      <Link to="/" search={{ lang: 'it' }}>
        GMG Seta
      </Link>
    </main>
  ),
});
