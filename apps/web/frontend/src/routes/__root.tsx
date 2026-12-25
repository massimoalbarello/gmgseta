import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router';
import type { Homepage } from '../../../shared/homepage';
export const Route = createRootRouteWithContext<{ homepage: Homepage }>()({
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
