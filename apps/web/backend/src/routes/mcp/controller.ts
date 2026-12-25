import { timingSafeEqual } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/server';
import { type Auth, mcpServerUrl } from 'context-assets/lib/auth/better-auth.ts';
import { elysiaErrorHandler } from 'context-assets/lib/errors.ts';
import { createMcpTransport } from 'context-assets/lib/mcp/transport.ts';
import { createAuthController } from 'context-assets/routes/api/auth/controller.ts';
import { createMcpClientsController } from 'context-assets/routes/api/mcp/clients/controller.ts';
import { createOwnerRegistrationController } from 'context-assets/routes/api/owner-registration/controller.ts';
import { createAuthDiscoveryController } from 'context-assets/routes/auth-discovery/controller.ts';
import { registerAssetTools } from 'context-assets/routes/mcp/assets/tools.ts';
import { AssetTransferCapabilities } from 'context-assets/routes/mcp/assets/transfer-capabilities.ts';
import { createAssetTransferController } from 'context-assets/routes/mcp/assets/transfer-controller.ts';
import { registerCollectionTools } from 'context-assets/routes/mcp/collections/tools.ts';
import { createMcpController } from 'context-assets/routes/mcp/controller.ts';
import { registerKnowledgePageTools } from 'context-assets/routes/mcp/pages/tools.ts';
import type { AssetsServiceContract } from 'context-assets/services/assets/service.ts';
import type { CollectionsServiceContract } from 'context-assets/services/collections/service.ts';
import type { KnowledgePagesServiceContract } from 'context-assets/services/knowledge-pages/service.ts';
import type { McpClientAuthorizationsServiceContract } from 'context-assets/services/mcp-client-authorizations/service.ts';
import type { OwnerRegistrationServiceContract } from 'context-assets/services/owner-registration/service.ts';
import { Elysia } from 'elysia';
import { adminLibrary } from '#backend/routes/admin/controller.ts';
import { minimumSetupLength } from '../../../../shared/admin';

function validSetup({ code, request }: { code: string; request: Request }) {
  const supplied = Buffer.from(request.headers.get('x-admin-setup') ?? '');
  const expected = Buffer.from(code);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function connections({
  auth,
  baseUrl,
  setupCode,
  ownerRegistrationService,
  clientAuthorizationsService,
  assetsService,
  collectionsService,
  pagesService,
}: {
  auth: Auth;
  baseUrl: URL;
  setupCode?: string;
  ownerRegistrationService: OwnerRegistrationServiceContract;
  clientAuthorizationsService: McpClientAuthorizationsServiceContract;
  assetsService: AssetsServiceContract;
  collectionsService: CollectionsServiceContract;
  pagesService: KnowledgePagesServiceContract;
}) {
  // Context Use otherwise lets the first public visitor claim the instance.
  const protectedAuth: Auth = {
    ...auth,
    async handler(request) {
      if (request.method === 'GET' && new URL(request.url).pathname.startsWith('/.well-known/')) {
        return auth.handler(request);
      }
      const { ownerRegistered } = await ownerRegistrationService.status();
      if (!ownerRegistered) {
        if (!setupCode || setupCode.length < minimumSetupLength) {
          return new Response('Administrator setup unavailable', { status: 503 });
        }
        if (!validSetup({ code: setupCode, request })) {
          return new Response('Administrator setup required', { status: 403 });
        }
      }
      return auth.handler(request);
    },
  };
  const transferCapabilities = new AssetTransferCapabilities({ baseUrl });
  const transport = createMcpTransport({
    createServer: ({ principal }) => {
      const server = new McpServer(
        { name: 'gmgseta', version: '1.0.0' },
        {
          instructions:
            'Manage GMG Seta editorial pages and photos. Upload JPEG, PNG or WebP up to 10 MiB and 20 megapixels. Creation is private. Only publish on explicit request using update_resource_collections. Use homepage-hero (cover, footer or logo), homepage-craft (studio or detail), homepage-bespoke (project) or homepage-gallery (scarf or boutique). Photos need title-it, text-it, title-en, text-en. Match group-id for views of one scarf or steps in one project. Pages need role intro, language it or en. The public site reads the H1 and first paragraph (up to 280 characters). Lower order wins. Each photo displays once. Remove membership to unpublish.',
        },
      );
      registerAssetTools({ server, principal, assetsService, transferCapabilities });
      registerKnowledgePageTools({ server, principal, pagesService });
      registerCollectionTools({ server, principal, collectionsService, pagesService });
      return server;
    },
  });
  const routes = new Elysia()
    .onError(elysiaErrorHandler)
    .use(createAuthDiscoveryController({ auth: protectedAuth }))
    .group('/api', (api) =>
      api
        .use(createAuthController({ auth: protectedAuth }))
        .use(createOwnerRegistrationController({ ownerRegistrationService }))
        .use(
          createMcpClientsController({
            auth,
            clientAuthorizationsService,
            mcpServerUrl: mcpServerUrl({ baseUrl }),
          }),
        ),
    )
    .use(adminLibrary({ auth, assetsService, pagesService, collectionsService }))
    .use(createMcpController({ auth, clientAuthorizationsService, transport }))
    .use(createAssetTransferController({ assetsService, transferCapabilities }));
  return { routes, close: () => transport.close() };
}
