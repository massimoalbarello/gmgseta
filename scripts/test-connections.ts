import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { type APIRequestContext, type Page, request } from 'playwright';
import { photoUrl as assetUrl, heroPhoto, originalPhotos } from '../apps/web/shared/photos';
import { products } from '../apps/web/shared/products';
import { sampleJpeg } from '../apps/web/test/fixtures';

const callback = 'http://127.0.0.1/callback';
const noContent = 204;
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
  for (const resource of [
    'pages?limit=1&offset=0&status=active',
    'assets?limit=1&offset=0&status=active',
    'collections?limit=1&offset=0',
    'collections/homepage-gallery/members?limit=1&offset=0',
    'assets/unused-shot/thumbnail',
  ]) {
    assert.equal(
      (await page.request.get(`${origin}/api/admin/${resource}`)).status(),
      unauthorized,
    );
  }
  await page.goto(`${origin}/admin`);
  await page.getByLabel('Setup code').fill('too-short');
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page
    .getByRole('alert')
    .filter({ hasText: /at least 32 characters/ })
    .waitFor();
  await page.getByLabel('Setup code').fill(setupCode);
  await page.getByRole('alert').waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page.getByText('No pages.').waitFor();
  await page.getByRole('link', { name: 'Connections' }).click();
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
    'archive_knowledge_page',
    'create_asset_upload',
    'create_collection',
    'create_knowledge_page',
    'list_assets',
    'list_collections',
    'list_knowledge_pages',
    'query_collection',
    'read_asset',
    'read_collection',
    'read_hypermedia_curation_guide',
    'read_knowledge_page',
    'update_asset',
    'update_collection',
    'update_knowledge_page',
    'update_resource_collections',
  ]);
  const photos = await call({
    method: 'tools/call',
    params: { name: 'list_assets', arguments: { limit: originalPhotos.length } },
  });
  const library = (await photos.json()).result.structuredContent.items;
  assert.deepEqual(
    library.map((item: { readableId: string }) => item.readableId).sort(),
    [...originalPhotos].sort(),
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
  const tool = async ({
    name,
    args,
    expectedError,
  }: {
    name: string;
    args: object;
    expectedError?: string;
  }) => {
    const response = await call({ method: 'tools/call', params: { name, arguments: args } });
    const { result } = await response.json();
    if (expectedError) {
      assert.ok(result.isError);
      assert.equal(result.structuredContent.error.code, expectedError);
    } else {
      assert.ok(!result.isError, JSON.stringify(result.content));
    }
    return result.structuredContent;
  };
  return { list, tool };
}

type LibraryTool = Awaited<ReturnType<typeof uploadPhoto>>['tool'];

async function checkGrouping({
  page,
  update,
}: {
  page: Page;
  update: (collections: object) => Promise<unknown>;
}) {
  const scarf = products[0];
  const cards = page.locator('.products .product');
  const dialog = page.getByRole('dialog');
  await update({ 'homepage-gallery': { 'group-id': scarf.photo, order: '11' } });
  await page.reload();
  await cards.first().getByText('2 photos').waitFor();
  assert.equal(await cards.count(), products.length);
  await cards.first().click();
  await dialog.getByRole('heading', { name: scarf.title }).waitFor();
  await dialog.getByRole('button', { name: 'Next photo' }).click();
  await dialog.getByRole('heading', { name: 'Silk waves' }).waitFor();
  await dialog.getByText('Como silk').waitFor();
  assert.equal(await dialog.locator('img').getAttribute('src'), '/assets/unused-shot.jpg');
  assert.equal(await dialog.getByRole('link').count(), 0);
  await dialog.getByText(scarf.size, { exact: true }).waitFor();
  await page.keyboard.press('ArrowLeft');
  await dialog.getByRole('heading', { name: scarf.title }).waitFor();
  await page.keyboard.press('Escape');

  await update({ 'homepage-gallery': { order: '2' } });
  await page.reload();
  await cards.first().getByText('Silk waves').waitFor();
  await cards.first().click();
  await dialog.getByRole('button', { name: 'Next photo' }).click();
  await dialog.getByRole('heading', { name: scarf.title }).waitFor();
  await page.keyboard.press('Escape');

  await update({ 'homepage-gallery': { 'group-id': null, order: '15' } });
  await page.reload();
  await cards.nth(1).getByText('Silk waves').waitFor();
  assert.equal(await cards.count(), products.length + 1);
}

async function checkPublishing({
  page,
  origin,
  tool,
}: {
  page: Page;
  origin: string;
  tool: LibraryTool;
}) {
  const collections = await tool({ name: 'list_collections', args: {} });
  assert.deepEqual(collections.items.map((row: { readableId: string }) => row.readableId).sort(), [
    'homepage-bespoke',
    'homepage-craft',
    'homepage-gallery',
    'homepage-hero',
  ]);
  const address = 'context-use://asset/unused-shot';
  const update = (collections: object) =>
    tool({
      name: 'update_resource_collections',
      args: { address, collections, changeMessage: 'Test bilingual publishing' },
    });
  const photoUrl = `${origin}/assets/unused-shot.jpg`;
  const item = {
    'title-it': 'Onde di seta',
    'text-it': 'Seta di Como',
    'title-en': 'Silk waves',
    'text-en': 'Como silk',
  };
  await update({ 'homepage-gallery': { ...item, 'text-en': ' ' } });
  assert.equal((await page.request.get(photoUrl)).status(), notFound);
  assert.ok(
    !(await (await page.request.get(`${origin}/api/homepage`)).text()).includes('unused-shot'),
  );
  await update({ 'homepage-gallery': { 'text-en': item['text-en'] } });
  await page.goto(origin);
  const card = page.getByRole('button', { name: 'Scopri Onde di seta' });
  await card.getByText('Seta di Como').waitFor();
  await card.scrollIntoViewIfNeeded();
  await card.locator('img').evaluate((img: HTMLImageElement) => img.decode());
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByRole('button', { name: 'Explore Silk waves' }).click();
  await page.getByRole('dialog', { name: 'Silk waves' }).getByText('Como silk').waitFor();
  await page.keyboard.press('Escape');
  await tool({
    name: 'archive_asset',
    args: { address, changeMessage: 'Check published photo protection' },
    expectedError: 'resource_published',
  });
  await checkGrouping({ page, update });
  const edited = 'Changed </script><script>window.injected=true</script>';
  await update({
    'homepage-gallery': { 'text-en': edited },
  });
  await page.reload();
  await page.getByText(edited, { exact: true }).first().waitFor();
  assert.equal(await page.evaluate(() => 'injected' in window), false);
  await update({
    'homepage-hero': item,
    'homepage-craft': item,
    'homepage-bespoke': { ...item, 'group-id': 'flora' },
  });
  await page.reload();
  await page.locator('.hero-visual img[src*="unused-shot"]').waitFor();
  assert.equal(await page.locator('img[src*="unused-shot"]').count(), 1);
  await update({ 'homepage-hero': { role: 'footer' } });
  await page.reload();
  const illustration = page.getByRole('contentinfo').locator('img');
  await illustration.scrollIntoViewIfNeeded();
  await illustration.evaluate((img: HTMLImageElement) => img.decode());
  assert.equal(await page.locator('.hero-visual img').getAttribute('src'), assetUrl(heroPhoto));
  assert.equal(await page.locator('img[src*="unused-shot"]').count(), 1);
  await update({ 'homepage-hero': { role: 'logo' } });
  await page.reload();
  const icon = await page.locator('link[rel="icon"]').getAttribute('href');
  assert.ok(icon);
  const favicon = await page.request.get(new URL(icon, origin).href);
  assert.equal(favicon.headers()['content-type'], 'image/png');
  const iconSize = 64;
  const metadata = await new Bun.Image(await favicon.body()).metadata();
  assert.deepEqual([metadata.format, metadata.width, metadata.height], ['png', iconSize, iconSize]);
  assert.equal(await page.locator('.hero-visual img').getAttribute('src'), assetUrl(heroPhoto));
  assert.equal(await page.locator('img[src*="unused-shot"]').count(), 0);
  await update({ 'homepage-hero': null });
  assert.equal((await page.request.get(new URL(icon, origin).href)).status(), noContent);
  await page.reload();
  await page.locator('.footer-bottom').waitFor();
  assert.equal(await illustration.count(), 0);
  await page.getByRole('tab', { name: /Silk waves/ }).click();
  await page.getByRole('tabpanel').getByText('Como silk').waitFor();
  await update({ 'homepage-craft': { role: 'studio', order: '1' } });
  await page.reload();
  await page.locator('.studio').getByText('Silk waves').waitFor();
  await update({ 'homepage-craft': null, 'homepage-bespoke': { 'group-id': null } });
  await page.reload();
  const cover = page.locator('#su-misura .project');
  await cover.getByRole('img', { name: 'Como silk' }).waitFor();
  assert.equal((await cover.innerText()).trim(), '');
  const placeDetail = (fields: object | null) =>
    tool({
      name: 'update_resource_collections',
      args: {
        address: `context-use://asset/${products[0].photo}`,
        collections: { 'homepage-bespoke': fields },
        changeMessage: 'Check project steps',
      },
    });
  await placeDetail({ ...item, 'title-en': 'Finished gift', 'group-id': 'flora', order: '12' });
  await update({ 'homepage-bespoke': { 'group-id': 'flora', order: '10' } });
  await page.reload();
  const project = page.getByRole('article', { name: 'Silk waves' });
  await project.waitFor();
  assert.equal(await page.locator('img[src*="unused-shot"]').count(), 1);
  assert.equal(await page.locator('img[src*="collection-blossom"]').count(), 1);
  await project.getByRole('button', { name: /Finished gift/ }).click();
  const viewer = project.getByRole('dialog', { name: 'Finished gift' });
  await viewer.getByRole('img', { name: 'Finished gift' }).waitFor();
  await viewer.getByRole('button', { name: 'Close' }).click();
  await viewer.waitFor({ state: 'detached' });
  await placeDetail(null);
  await update({
    'homepage-bespoke': null,
    'homepage-gallery': { role: 'boutique', 'text-en': 'Visit the studio' },
  });
  await page.reload();
  await page.getByRole('region', { name: 'The boutique' }).getByText('Visit the studio').waitFor();
  await update({ 'homepage-gallery': null });
  assert.equal((await page.request.get(photoUrl)).status(), notFound);
  await page.reload();
  await page.getByRole('heading', { name: 'Silk scarves made in Italy.' }).waitFor();
  assert.equal(await page.locator('img[src*="unused-shot"]').count(), 0);
}

async function checkPages({
  page,
  origin,
  tool,
}: {
  page: Page;
  origin: string;
  tool: LibraryTool;
}) {
  const { guide_version } = await tool({ name: 'read_hypermedia_curation_guide', args: {} });
  const changeMessage = 'Test homepage introductions';
  const create = async (markdown: string) =>
    (
      await tool({
        name: 'create_knowledge_page',
        args: { markdown, guide_version, changeMessage },
      })
    ).address;
  const english = await create(
    '# The silk archive\n\nPrinted in **Como**.\n\nPrivate research notes.',
  );
  const italian = await create('# Archivio tessile\n\nStampato a Como.');
  const place = ({ address, fields }: { address: string; fields: object | null }) =>
    tool({
      name: 'update_resource_collections',
      args: { address, changeMessage, collections: { 'homepage-craft': fields } },
    });
  const current = async () => await (await page.request.get(`${origin}/api/homepage`)).text();
  await place({ address: english, fields: { language: 'en' } });
  assert.ok(!(await current()).includes('The silk archive'));
  await place({ address: english, fields: { role: 'intro' } });
  await place({ address: italian, fields: { role: 'intro', language: 'it' } });
  assert.ok(!(await current()).includes('Private research notes'));
  await page.goto(`${origin}/?lang=en`);
  await page.getByRole('heading', { name: 'The silk archive' }).waitFor();
  await page.getByText('Printed in Como.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'IT', exact: true }).click();
  await page.getByRole('heading', { name: 'Archivio tessile' }).waitFor();
  const { revisionNumber } = await tool({
    name: 'read_knowledge_page',
    args: { address: italian },
  });
  await tool({
    name: 'update_knowledge_page',
    args: {
      guide_version,
      expectedRevisionNumber: revisionNumber,
      address: italian,
      changeMessage,
      markdown: '# Archivio tessile\n\nSeta e colore.',
    },
  });
  await page.reload();
  await page.getByText('Seta e colore.', { exact: true }).waitFor();
  await place({ address: italian, fields: null });
  await place({ address: english, fields: null });
  assert.ok(!(await current()).includes('Archivio tessile'));
  return { english, italian };
}

async function createIndex({
  tool,
  english,
  italian,
}: {
  tool: LibraryTool;
  english: string;
  italian: string;
}) {
  const changeMessage = 'Test mixed collection tables';
  await tool({
    name: 'create_collection',
    args: {
      title: 'Atelier index',
      description: 'Editorial pages and photographs from the Como atelier.',
      properties: [
        { key: 'section', title: 'Section', type: 'text' },
        { key: 'language', title: 'Language', type: 'category', options: ['Italian', 'English'] },
        { key: 'review', title: 'Review date', type: 'date' },
      ],
      changeMessage,
    },
  });
  const add = ({ address, fields }: { address: string; fields: object }) =>
    tool({
      name: 'update_resource_collections',
      args: { address, changeMessage, collections: { 'atelier-index': fields } },
    });
  await add({
    address: italian,
    fields: { language: 'Italian', section: 'Introduction', review: '2026-03-20' },
  });
  await add({ address: english, fields: { section: 'Introduction', language: 'English' } });
  const photoCount = 12;
  for (const photo of originalPhotos.slice(0, photoCount)) {
    await add({ address: `context-use://asset/${photo}`, fields: { section: 'Photography' } });
  }
}

async function checkCollectionTable(page: Page) {
  const table = page.getByRole('table', { name: 'Atelier index' });
  const rows = table.getByRole('rowheader');
  await table.getByRole('rowheader', { name: /Archivio tessile/i }).waitFor();
  assert.deepEqual(await table.getByRole('columnheader').allTextContents(), [
    'Title or name',
    'Section',
    'Language',
    'Review date',
  ]);
  const values = (title: string) =>
    table.getByRole('row').filter({ hasText: title }).getByRole('cell').allTextContents();
  assert.deepEqual(await values('Archivio tessile'), ['Introduction', 'Italian', '2026-03-20']);
  assert.deepEqual(await values('atelier-disegno'), ['Photography', '—', '—']);
  const first = await rows.allTextContents();
  await page.screenshot({ path: 'artifacts/collections.png', fullPage: true });
  const next = page.waitForRequest(
    (req) => new URL(req.url()).pathname === '/api/admin/collections/atelier-index/members',
  );
  await page.getByRole('link', { name: 'Next', exact: true }).click();
  assert.equal(new URL((await next).url()).searchParams.get('offset'), String(first.length));
  await table.getByRole('rowheader', { name: /The silk archive/i }).waitFor();
  assert.deepEqual(await values('The silk archive'), ['Introduction', 'English', '—']);
  assert.equal(await page.getByRole('link', { name: 'Next', exact: true }).count(), 0);
  await page.reload();
  await table.getByRole('rowheader', { name: /The silk archive/i }).waitFor();
  await page.getByRole('link', { name: 'Previous', exact: true }).click();
  await table.getByRole('rowheader', { name: /Archivio tessile/i }).waitFor();
  assert.deepEqual(await rows.allTextContents(), first);
  await page.getByRole('link', { name: /Homepage gallery/ }).click();
  const gallery = page.getByRole('table', { name: 'Homepage gallery' });
  await gallery.getByRole('columnheader', { name: 'Title · Italiano' }).waitFor();
  await gallery.getByRole('rowheader', { name: /collection-blossom/ }).waitFor();
  assert.equal(await gallery.getByRole('columnheader', { name: 'Review date' }).count(), 0);
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const name = gallery.getByRole('rowheader').first();
  const start = (await name.boundingBox())!.x;
  const scroll = page.getByRole('region', { name: 'Homepage gallery columns' });
  await scroll.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  assert.ok(await scroll.evaluate((element) => element.scrollLeft > 0));
  assert.equal((await name.boundingBox())!.x, start);
  await gallery
    .getByRole('columnheader')
    .first()
    .evaluate((element) =>
      element.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' }),
    );
  await page.screenshot({ path: 'artifacts/collections-mobile.png' });
  await page.setViewportSize(viewport);
}

async function checkCollectionPagination({ page, tool }: { page: Page; tool: LibraryTool }) {
  const additionalCollections = 8;
  for (let index = 1; index <= additionalCollections; index++) {
    await tool({
      name: 'create_collection',
      args: {
        title: `Studio ${index}`,
        description: 'Studio project references',
        changeMessage: 'Check collection pagination',
      },
    });
  }
  await page.reload();
  const picker = page.getByRole('navigation', { name: 'Collections pagination' });
  await picker.getByRole('link', { name: 'Next' }).click();
  const empty = page.getByRole('table', { name: `Studio ${additionalCollections}` });
  await empty.getByRole('columnheader', { name: 'Title or name' }).waitFor();
  await page.getByText('No members.').waitFor();
  assert.equal(await empty.getByRole('rowheader').count(), 0);
  await picker.getByRole('link', { name: 'Previous' }).click();
  await page.getByRole('table', { name: 'Atelier index' }).waitFor();
}

async function checkLibrary({
  page,
  origin,
  tool,
}: {
  page: Page;
  origin: string;
  tool: LibraryTool;
}) {
  const link = (name: string) => page.getByRole('link', { name, exact: true });
  for (const path of ['pages?status=active&limit=1&offset=1', 'collections?limit=1&offset=1']) {
    const response = await page.request.get(`${origin}/api/admin/${path}`);
    assert.match(response.headers()['cache-control']!, /no-store/);
    const { items, total, nextOffset } = await response.json();
    assert.equal(items.length, 1);
    assert.equal(nextOffset, total === 2 ? null : 2);
  }
  await page.goto(`${origin}/admin`);
  await page.getByRole('heading', { name: 'Archivio tessile' }).waitFor();
  await page.getByRole('heading', { name: 'The silk archive' }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'artifacts/pages.png' });
  await link('Archived').click();
  await page.getByText('No archived pages.').waitFor();
  await link('Assets').click();
  const assets = page.getByRole('region', { name: 'Assets' });
  await assets.getByText('Unused shot').waitFor();
  await assets
    .getByRole('listitem')
    .filter({ hasText: 'Unused shot' })
    .locator('img')
    .evaluate((img: HTMLImageElement) => img.decode());
  const first = await assets.getByRole('listitem').allTextContents();
  assert.ok(first.length < originalPhotos.length);
  await page.screenshot({ path: 'artifacts/assets.png', fullPage: true });
  const next = page.waitForRequest((req) => new URL(req.url()).pathname === '/api/admin/assets');
  await link('Next').click();
  assert.equal(new URL((await next).url()).searchParams.get('offset'), String(first.length));
  await link('Previous').waitFor();
  const second = await assets.getByRole('listitem').allTextContents();
  assert.equal(new Set([...first, ...second]).size, originalPhotos.length + 1);
  assert.equal(await link('Next').count(), 0);
  await page.reload();
  await link('Previous').waitFor();
  assert.deepEqual(await assets.getByRole('listitem').allTextContents(), second);
  await link('Previous').click();
  await assets.getByText('Unused shot').waitFor();
  await page.goto(`${origin}/admin?tab=assets&page=999`);
  await link('First page').click();
  await assets.getByText('Unused shot').waitFor();
  await tool({
    name: 'archive_asset',
    args: {
      address: 'context-use://asset/unused-shot',
      changeMessage: 'Check archived photo browsing',
    },
  });
  await link('Archived').click();
  await assets.getByText('Unused shot').waitFor();
  assert.equal(await assets.getByRole('listitem').count(), 1);
  await assets.locator('img').evaluate((img: HTMLImageElement) => img.decode());
  await link('Collections').click();
  await checkCollectionTable(page);
  await checkCollectionPagination({ page, tool });
  await link('Connections').click();
}

export async function testConnections(input: Check) {
  const { page, origin } = input;
  const timeout = 8000;
  page.setDefaultTimeout(timeout);
  await registerOwner(input);
  await using client = await request.newContext();
  const access = await connect({ ...input, client });
  const { list, tool } = await uploadPhoto({ client, origin, access });
  await checkPublishing({ page, origin, tool });
  const pages = await checkPages({ page, origin, tool });
  await createIndex({ tool, ...pages });
  await checkLibrary({ page, origin, tool });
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
