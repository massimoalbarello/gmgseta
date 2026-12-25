import { useForm } from '@tanstack/react-form';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { type Photo, photoUrl } from '../../../shared/photos';
import { libraryKey, libraryOptions, publishPhoto } from '../queries/photos';
import '../manage.css';

export const Route = createFileRoute('/manage')({ component: Manager });

function Manager() {
  const [token, setToken] = useState('');
  return (
    <main className="manager">
      <header>
        <a href="/">GMG SETA</a>
        {token && (
          <button type="button" onClick={() => setToken('')}>
            Sign out
          </button>
        )}
      </header>
      <h1>Photography</h1>
      {token ? <LibrarySession token={token} /> : <Access onAccess={setToken} />}
    </main>
  );
}

function Access({ onAccess }: { onAccess: (token: string) => void }) {
  const form = useForm({
    defaultValues: { token: '' },
    onSubmit: ({ value }) => onAccess(value.token.trim()),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="token">
        {(field) => (
          <label>
            Access token
            <input
              type="password"
              required
              autoComplete="off"
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          </label>
        )}
      </form.Field>
      <button type="submit">Open library</button>
    </form>
  );
}

function LibrarySession({ token }: { token: string }) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <Library token={token} />
    </QueryClientProvider>
  );
}
function Library({ token }: { token: string }) {
  const client = useQueryClient();
  const library = useQuery(libraryOptions(token));
  const publish = useMutation({
    mutationFn: publishPhoto(token),
    onSuccess: () => client.invalidateQueries({ queryKey: libraryKey }),
  });
  if (library.isPending) {
    return <p role="status">Loading photos…</p>;
  }
  if (library.error) {
    return <p role="alert">{library.error.message}</p>;
  }
  return (
    <>
      <p>
        Publishing updates the website immediately. Choose a JPEG, PNG or WebP up to 10 MB and 20
        megapixels.
      </p>
      {publish.error && <p role="alert">{publish.error.message}</p>}
      {publish.isSuccess && <p role="status">Published {publish.variables.position}.</p>}
      <div className="library">
        {library.data.map(({ position, versions }) => {
          const [current, ...previous] = versions;
          return (
            <article key={position}>
              {current ? (
                <img src={`${photoUrl(position)}?v=${current.version}`} alt={position} />
              ) : (
                <div className="empty-photo">No photo</div>
              )}
              <h2>{position.replaceAll('-', ' ')}</h2>
              <Upload
                position={position}
                disabled={publish.isPending}
                onPublish={(file) => publish.mutate({ position, file })}
              />
              {previous.length > 0 && (
                <details>
                  <summary>Previous versions</summary>
                  {previous.map((item) => (
                    <button
                      type="button"
                      key={item.version}
                      disabled={publish.isPending}
                      onClick={() => publish.mutate({ position, version: item.version })}
                    >
                      Restore {new Date(item.publishedAt).toLocaleString()}
                    </button>
                  ))}
                </details>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}

function Upload({
  position,
  disabled,
  onPublish,
}: {
  position: Photo;
  disabled: boolean;
  onPublish: (file: File) => void;
}) {
  const form = useForm({
    defaultValues: { file: null as File | null },
    onSubmit: ({ value }) => {
      if (value.file) {
        onPublish(value.file);
      }
    },
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="file">
        {(field) => (
          <input
            type="file"
            aria-label={`Choose photo for ${position}`}
            required
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => field.handleChange(event.target.files?.[0] ?? null)}
          />
        )}
      </form.Field>
      <button type="submit" disabled={disabled}>
        Publish photo
      </button>
    </form>
  );
}
