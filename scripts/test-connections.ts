import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { type APIRequestContext, type Page, request } from 'playwright';
import { publicPhotos } from '../apps/web/shared/photos';
import { sampleJpeg } from '../apps/web/test/fixtures';

const callback = 'http://127.0.0.1/callback';
const unauthorized = 401;
const notFound = 404;
const verifierLength = 32;
type Check = { page: Page; origin: string; setupCode: string };

async function registerOwner({ page, origin, setupCode }: Check) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable', { enableUI: false });
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      ctap2Version: 'ctap2_1',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      automaticPresenceSimulation: true,
      isUserVerified: true,
    },
  });
  const forbidden = 403;
  const setup = await page.request.get(`${origin}/api/auth/passkey/generate-register-options`, {
    headers: { 'x-admin-setup': 'wrong-code' },
  });
  assert.equal(setup.status(), forbidden);
  assert.equal((await page.request.get(`${origin}/api/mcp/clients`)).status(), unauthorized);
  await page.goto(`${origin}/admin`);
  await page.getByLabel('Setup code').fill(setupCode);
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page.getByText('No clients connected yet.').waitFor();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Sign in with passkey' }).waitFor();
}

async function connect({ page, origin, client }: Check & { client: APIRequestContext }) {
  const auth = `${origin}/api/auth/oauth2`;
  const discovery = await client.get(`${origin}/.well-known/oauth-protected-resource/mcp`);
  assert.equal((await discovery.json()).resource, `${origin}/mcp`);
  const registration = await client.post(`${auth}/register`, {
    data: {
      client_name: 'Studio client',
      application_type: 'native',
      redirect_uris: [callback],
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      scope: 'mcp offline_access',
    },
  });
  assert.ok(registration.ok(), `Registration status ${registration.status()}`);
  const clientId = (await registration.json()).client_id;
  const verifier = randomBytes(verifierLength).toString('base64url');
  const resource = `${origin}/mcp`;
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: callback,
    scope: 'mcp offline_access',
    state: 'test-state',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    resource,
  });
  await page.route(`${callback}**`, (route) => route.fulfill({ body: 'Connected' }));
  await page.goto(`${auth}/authorize?${params}`);
  await page.getByRole('button', { name: 'Sign in with passkey' }).click();
  await page.getByRole('button', { name: 'Deny' }).click();
  await page.waitForURL(`${callback}**`);
  assert.equal(new URL(page.url()).searchParams.get('error'), 'access_denied');
  assert.equal(
    (await (await page.request.get(`${origin}/api/mcp/clients`)).json()).items.length,
    0,
  );
  await page.goto(`${auth}/authorize?${params}`);
  await page.getByLabel('Client name').fill('Studio client');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'artifacts/approval.png', fullPage: true });
  await page.getByRole('button', { name: 'Approve access' }).click();
  await page.waitForURL(`${callback}**`);
  const result = new URL(page.url()).searchParams;
  assert.equal(result.get('state'), 'test-state');
  const code = result.get('code');
  assert.ok(code);
  const token = await client.post(`${auth}/token`, {
    form: {
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      code_verifier: verifier,
      redirect_uri: callback,
      resource,
    },
  });
  assert.ok(token.ok(), `Token exchange status ${token.status()}`);
  return (await token.json()).access_token as string;
}

async function uploadPhoto({
  client,
  origin,
  access,
}: {
  client: APIRequestContext;
  origin: string;
  access: string;
}) {
  const version = '2026-07-28';
  const call = async ({
    method,
    params,
  }: {
    method: string;
    params?: { name: string; arguments: object };
  }) =>
    client.post(`${origin}/mcp`, {
      headers: {
        authorization: `Bearer ${access}`,
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': version,
        'mcp-method': method,
        ...(params ? { 'mcp-name': params.name } : {}),
      },
      data: {
        jsonrpc: '2.0',
        id: 1,
        method,
        params: {
          ...params,
          _meta: {
            'io.modelcontextprotocol/protocolVersion': version,
            'io.modelcontextprotocol/clientCapabilities': {},
          },
        },
      },
    });
  const list = () => call({ method: 'tools/list' });
  const response = await list();
  if (!response.ok()) {
    throw new Error(await response.text());
  }
  const tools = await response.json();
  assert.deepEqual(tools.result.tools.map((tool: { name: string }) => tool.name).sort(), [
    'archive_asset',
    'create_asset_upload',
    'list_assets',
    'read_asset',
    'update_asset',
  ]);
  const photos = await call({
    method: 'tools/call',
    params: { name: 'list_assets', arguments: { limit: publicPhotos.length } },
  });
  const library = (await photos.json()).result.structuredContent.items;
  assert.deepEqual(
    library.map((item: { readableId: string }) => item.readableId).sort(),
    [...publicPhotos].sort(),
  );
  const issued = await call({
    method: 'tools/call',
    params: {
      name: 'create_asset_upload',
      arguments: { name: 'Unused shot', changeMessage: 'Check private upload' },
    },
  });
  const transfer = (await issued.json()).result.structuredContent;
  assert.equal(new URL(transfer.url).origin, origin);
  const options = { headers: transfer.requiredHeaders, data: sampleJpeg() };
  const upload = await client.put(transfer.url, options);
  assert.ok(upload.ok(), `Image transfer status ${upload.status()}`);
  assert.equal((await upload.json()).readableId, 'unused-shot');
  const replay = await client.put(transfer.url, options);
  assert.equal(replay.status(), notFound);
  assert.equal((await client.get(`${origin}/assets/unused-shot.jpg`)).status(), notFound);
  return list;
}

export async function testConnections(input: Check) {
  const { page, origin } = input;
  const timeout = 8000;
  page.setDefaultTimeout(timeout);
  await registerOwner(input);
  await using client = await request.newContext();
  const access = await connect({ ...input, client });
  const list = await uploadPhoto({ client, origin, access });
  await page.goto(`${origin}/admin`);
  await page.getByText('Studio client').waitFor();
  await page.getByText(`${origin}/mcp`).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'artifacts/connections.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: 'artifacts/connections-mobile.png', fullPage: true });
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Revoke access' }).click();
  await page.getByText('No clients connected yet.').waitFor();
  assert.equal((await list()).status(), unauthorized);
}
