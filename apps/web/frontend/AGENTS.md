# Frontend invariants

The [root engineering principles](../../../AGENTS.md) apply here. Load guidance for the part being changed:

- `src/queries/`: [Queries](src/queries/AGENTS.md) for API calls, keys and cache policy.
- `src/routes/`: [Routes](src/routes/AGENTS.md) for navigation, loaders and URL state.
- `test/`: [Frontend tests](test/AGENTS.md) for user-visible behavior.
- Application presentation and interaction: [UI decisions](UI-GUIDELINES.md).

## Components and state

- Keep shareable state in TanStack Router, server data in TanStack Query, and form state in
  TanStack Form. Query modules own the typed Eden client boundary.

- Presentational components do not own data fetching, mutation orchestration, navigation, or cache
  policy. Prefer composition over reusable components whose callers require mode flags.
- Keep state at its narrowest owner. Do not copy server, router, or form state into React state
  unless it is an intentional draft with an explicit synchronization rule.
- Use an effect only to synchronize with an external system. Data fetching, derivation, user
  actions, form operations, navigation, and application workflows belong to their established
  owners rather than `useEffect`.
- Prefer lifecycle and transition state exposed by the owning system over elapsed-time guesses.
  Use a timer only when time itself is part of the interaction contract, such as debouncing,
  animation pacing, or an explicit timeout—not to infer that a query, navigation, or render has
  finished.

## Contracts and trust

- Backend validation remains authoritative. Add client validation only when it improves a concrete
  form or URL boundary; do not duplicate backend contracts to create a parallel schema.
