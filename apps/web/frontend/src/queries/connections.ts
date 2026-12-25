import type { ContextUseApi } from '@context-use/context-use/client';
import { treaty } from '@elysiajs/eden';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { type QueryClient, queryOptions } from '@tanstack/react-query';
import { minimumSetupLength } from '../../../shared/admin';

const api = () => treaty<ContextUseApi>(window.location.origin).api;

const connectionsKey = ['connections'] as const;
export function dashboardOptions() {
  return queryOptions({
    queryKey: connectionsKey,
    retry: false,
    queryFn: async () => {
      const owner = await api()['owner-registration'].get();
      if (owner.error) {
        throw new Error('Could not load registration status.');
      }
      if (!owner.data.ownerRegistered) {
        return { state: 'setup' } as const;
      }
      if (!(await auth({ path: 'get-session' }))) {
        return { state: 'login' } as const;
      }
      return { state: 'connected' } as const;
    },
  });
}

export function checkSession({ client, status }: { client: QueryClient; status: number }) {
  const unauthorized = 401;
  if (status === unauthorized) {
    client.setQueryData(dashboardOptions().queryKey, { state: 'login' });
  }
}

export function connectionsOptions() {
  return queryOptions({
    queryKey: [...connectionsKey, 'clients'],
    gcTime: 0,
    retry: false,
    queryFn: async ({ client }) => {
      const response = await api().mcp.clients.get();
      checkSession({ client, status: response.status });
      if (response.error) {
        throw new Error('Could not load your clients.');
      }
      return response.data;
    },
  });
}

export function clientOptions(clientId: string) {
  return queryOptions({
    queryKey: [...connectionsKey, 'approval', clientId],
    gcTime: 0,
    retry: false,
    queryFn: async ({ client }) => {
      const result = await api().mcp['authorization-client'].get({ query: { clientId } });
      checkSession({ client, status: result.status });
      if (result.error) {
        throw new Error('Unknown client. Restart the connection in your MCP client.');
      }
      return result.data;
    },
  });
}

// Better Auth owns these protocol endpoints outside the Eden API contract.
async function auth<T>({
  path,
  body,
  code,
}: {
  path: string;
  body?: unknown;
  code?: string;
}): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(code ? { 'x-admin-setup': code } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (!response.ok) {
    const unavailable = 503;
    const forbidden = 403;
    if (code && response.status === unavailable) {
      throw new Error(
        `Admin setup is unavailable. Check that ADMIN_SETUP_CODE is set in Nibrun with at least ${minimumSetupLength} characters.`,
      );
    }
    if (code && response.status === forbidden && !body) {
      throw new Error(
        'That code didn’t match. Copy the full value of ADMIN_SETUP_CODE from Nibrun and try again.',
      );
    }
    throw new Error(
      code
        ? 'Passkey registration failed. Reload the page and try again.'
        : 'Request failed. Sign in again or restart the connection.',
    );
  }
  return response.json();
}

export async function signIn(code?: string) {
  if (code !== undefined) {
    if (code.length < minimumSetupLength) {
      throw new Error(`The setup code must be at least ${minimumSetupLength} characters long.`);
    }
    const optionsJSON = await auth<Parameters<typeof startRegistration>[0]['optionsJSON']>({
      path: 'passkey/generate-register-options?name=GMG%20Seta',
      code,
    });
    const response = await startRegistration({ optionsJSON });
    await auth({
      path: 'passkey/verify-registration',
      code,
      body: { response, createSession: true, name: 'GMG Seta' },
    });
  } else {
    const optionsJSON = await auth<Parameters<typeof startAuthentication>[0]['optionsJSON']>({
      path: 'passkey/generate-authenticate-options',
    });
    const response = await startAuthentication({ optionsJSON });
    await auth({ path: 'passkey/verify-authentication', body: { response } });
  }
}

export async function signOut() {
  await auth({ path: 'sign-out', body: {} });
  window.location.replace('/admin');
}

export async function revoke(clientAuthorizationId: string) {
  const result = await api()
    .mcp.clients({ clientAuthorizationId })
    .archive.put({ changeMessage: 'Revoke GMG Seta library access' });
  if (result.error) {
    throw new Error('Could not revoke access. Refresh and try again.');
  }
}

export async function decide({ query, name }: { query: string; name?: string }) {
  const params = new URLSearchParams(query);
  const clientId = params.get('client_id');
  const codeChallenge = params.get('code_challenge');
  const callback = params.get('redirect_uri');
  if (!clientId || !codeChallenge || !callback || params.get('code_challenge_method') !== 'S256') {
    throw new Error('Invalid connection. Start again in your MCP client.');
  }
  if (name !== undefined) {
    const result = await api().mcp.clients.post({
      clientId,
      codeChallenge,
      name,
      changeMessage: 'Approve GMG Seta library access',
    });
    if (result.error) {
      throw new Error('Use a unique client name or restart the connection.');
    }
  }
  const redirect = await auth<{ url: string }>({
    path: 'oauth2/consent',
    body: { accept: name !== undefined, oauth_query: query },
  });
  const target = new URL(redirect.url);
  const expected = new URL(callback);
  if (
    target.origin !== expected.origin ||
    target.pathname !== expected.pathname ||
    ['javascript:', 'data:', 'file:', 'blob:'].includes(target.protocol)
  ) {
    throw new Error('Unexpected callback. Restart the connection.');
  }
  window.location.assign(target.href);
}
