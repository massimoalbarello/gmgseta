import { useForm } from '@tanstack/react-form';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { minimumSetupLength } from '../../shared/admin';
import {
  clientOptions,
  dashboardOptions,
  decide,
  revoke,
  signIn,
  signOut,
} from './queries/connections';
import './styles.css';
import './admin.css';

createRoot(document.getElementById('root')!).render(<Admin />);

function Admin() {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <Dashboard />
    </QueryClientProvider>
  );
}

function Dashboard() {
  const account = useQuery(dashboardOptions());
  const logout = useMutation({ mutationFn: signOut });
  const data = account.data;
  const query = window.location.search.slice(1);
  const clientId = new URLSearchParams(query).get('client_id');
  return (
    <div className="admin">
      <header>
        <a href="/">GMG Seta</a>
        {data?.state === 'connected' && (
          <button
            type="button"
            className="minor"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Sign out
          </button>
        )}
      </header>
      <main>
        <p className="eyebrow">GMG Seta / Context Use</p>
        {account.isPending && <p role="status">Loading connections…</p>}
        {account.error && (
          <p role="alert">
            {account.error.message}{' '}
            <button type="button" className="minor" onClick={() => void account.refetch()}>
              Retry
            </button>
          </p>
        )}
        {logout.error && <p role="alert">{logout.error.message}</p>}
        {data && data.state !== 'connected' && <Login setup={data.state === 'setup'} />}
        {data?.state === 'connected' &&
          (clientId ? (
            <Approval query={query} clientId={clientId} />
          ) : (
            <Connections
              url={data.serverUrl}
              clients={data.items.filter((item) => !item.archivedAt)}
            />
          ))}
      </main>
    </div>
  );
}

function Login({ setup }: { setup: boolean }) {
  const cache = useQueryClient();
  const login = useMutation({
    mutationFn: signIn,
    onSuccess: () => cache.invalidateQueries({ queryKey: dashboardOptions().queryKey }),
  });
  const form = useForm({
    defaultValues: { code: '' },
    onSubmit: ({ value }) => login.mutate(setup ? value.code.trim() : undefined),
  });
  return (
    <>
      <h1>{setup ? 'Set up admin access' : 'Admin sign-in'}</h1>
      <p>
        {setup
          ? `Copy the full value of ADMIN_SETUP_CODE from the app’s Nibrun settings. It must contain at least ${minimumSetupLength} characters.`
          : 'Use your passkey to manage MCP connections to the website library.'}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        {setup && (
          <form.Field name="code">
            {(field) => (
              <label>
                Setup code
                <input
                  type="password"
                  autoComplete="off"
                  required
                  value={field.state.value}
                  onChange={(event) => {
                    if (login.isError) {
                      login.reset();
                    }
                    field.handleChange(event.target.value);
                  }}
                />
              </label>
            )}
          </form.Field>
        )}
        <button type="submit" disabled={login.isPending}>
          {setup ? 'Create passkey' : 'Sign in with passkey'}
        </button>
        {login.error && <p role="alert">{login.error.message}</p>}
      </form>
    </>
  );
}

function Connections({
  url,
  clients,
}: {
  url: string;
  clients: { id: string; name: string; createdAt: string }[];
}) {
  const copy = useMutation({ mutationFn: () => navigator.clipboard.writeText(url) });
  return (
    <>
      <h1>MCP connections</h1>
      <p>
        Add this server URL to your MCP client. Choose OAuth, then return here to approve access to
        the website library.
      </p>
      <div className="endpoint">
        <code>{url}</code>
        <button type="button" onClick={() => copy.mutate()}>
          {copy.isSuccess ? 'Copied' : 'Copy URL'}
        </button>
      </div>
      {copy.error && <p role="alert">Select and copy the URL above.</p>}
      <section>
        <h2>Connected clients</h2>
        {!clients.length && <p>No clients connected yet.</p>}
        {clients.map((client) => (
          <Client key={client.id} client={client} />
        ))}
      </section>
    </>
  );
}

function Client({ client }: { client: { id: string; name: string; createdAt: string } }) {
  const cache = useQueryClient();
  const archive = useMutation({
    mutationFn: revoke,
    onSuccess: () => cache.invalidateQueries({ queryKey: dashboardOptions().queryKey }),
  });
  return (
    <div className="client">
      <div>
        <strong>{client.name}</strong>
        <p>
          Connected{' '}
          {new Date(client.createdAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}
        </p>
      </div>
      <button
        className="minor"
        type="button"
        disabled={archive.isPending}
        onClick={() => {
          if (window.confirm(`Revoke website library access for ${client.name}?`)) {
            archive.mutate(client.id);
          }
        }}
      >
        Revoke access
      </button>
      {archive.error && <p role="alert">{archive.error.message}</p>}
    </div>
  );
}

function Approval({ clientId, query }: { clientId: string; query: string }) {
  const client = useQuery(clientOptions(clientId));
  if (!client.data) {
    return <p role="status">{client.error?.message ?? 'Checking client…'}</p>;
  }
  return (
    <Consent
      query={query}
      verified={client.data.verifiedClientId}
      suggestion={client.data.suggestedName ?? ''}
    />
  );
}

function Consent({
  query,
  verified,
  suggestion,
}: {
  query: string;
  verified: string | null;
  suggestion: string;
}) {
  const vote = useMutation({ mutationFn: decide });
  const form = useForm({
    defaultValues: { name: suggestion },
    onSubmit: ({ value }) => vote.mutate({ query, name: value.name.trim() }),
  });
  return (
    <>
      <h1>Connect a client</h1>
      <p>
        <strong>{suggestion || 'This client'}</strong> will be able to view, download, upload,
        rename and archive photographs. It can read, edit and archive pages and publish copy and
        photos through homepage collections. You can revoke access at any time.
      </p>
      <p className="identity">
        {verified ?? 'Unverified client. Only approve a connection you started.'}
        <br />
        Return address · {new URLSearchParams(query).get('redirect_uri')}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="name">
          {(field) => (
            <label>
              Client name
              <input
                required
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </label>
          )}
        </form.Field>
        <button type="submit" disabled={vote.isPending}>
          Approve access
        </button>
        <button
          type="button"
          className="minor"
          disabled={vote.isPending}
          onClick={() => vote.mutate({ query })}
        >
          Deny
        </button>
        {vote.error && <p role="alert">{vote.error.message}</p>}
      </form>
    </>
  );
}
