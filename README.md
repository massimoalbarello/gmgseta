# GMG Seta

[Website](https://gmgseta-7fvmjn.nibrun.app) · [English](https://gmgseta-7fvmjn.nibrun.app/?lang=en) · [Deployments](https://github.com/massimoalbarello/gmgseta/actions/workflows/deploy.yml)

Built on the [Bun full-stack template](https://github.com/massimoalbarello/bun-full-stack-template). The custom React site uses TanStack Router and pre-renders both languages. Elysia serves images from Context Use on the persistent volume. No face model, sync workers or visitor tracking run.

## Run locally

Use Bun 1.4.0 and Node 24. From the repository root, run `bun install --frozen-lockfile`, then `bun run dev` and open [localhost:5173](http://localhost:5173). To preview the layout with disposable sample images on separate ports, run `bun run dev:isolated`.

## Choose pictures

- In [products.ts](apps/web/shared/products.ts), each scarf has a `photo`, dimensions, copy and a shop link. Move a whole entry to change the collection order. The card and its detail view share the same product.
- In [photos.ts](apps/web/shared/photos.ts), `heroPhoto` sets the opening image. Each craft tab has its own `photo` and size. Check the dimensions and both languages’ alt text when changing a subject.
- Only named photos referenced by the deployed code are public. Upload order has no effect. Revert the code change to return to a previous selection.

## Connect an MCP client

1. On a new installation, set `ADMIN_SETUP_CODE` to a random secret of at least 32 characters in the [Nibrun app settings](https://app.nibrun.com/apps/01a1b740-e917-75fd-bffe-729f7ea6d20f) or the ignored `apps/web/.env` locally. Without it, the public site works and the first passkey cannot be registered.
2. Visit [the admin page](https://gmgseta-7fvmjn.nibrun.app/admin) or [localhost](http://localhost:5173/admin). Enter the setup code and create a passkey. Remove the setting after enrollment. Context Use has one owner for this library. Keep the passkey recoverable. The code cannot sign in or reset an existing owner.
3. Copy the server URL from **MCP connections**. Add it as a remote OAuth server in your client. The production URL is `https://gmgseta-7fvmjn.nibrun.app/mcp`. Use a client supporting the MCP 2026-07-28 protocol and HTTP file transfers.
4. Sign in with the passkey, verify the client and return address, give the connection a unique name and approve. Each client can be revoked independently from `/admin`.

## Add a photo

Ask the connected client to upload the file with a descriptive name. Context Use's `create_asset_upload` returns the single-use upload request. The client sends the raw bytes with the supplied headers and returns the asset's `readableId`. There is no separate site upload key. Keep transfer headers private.

Use a JPEG, PNG or WebP up to 10 MiB and 20 megapixels. The server converts it to JPEG. To show it on the website, use its `readableId` in the relevant product or photo entry, then open a pull request. Published names are reserved and the corresponding assets cannot be archived while in use. The other MCP tools are `list_assets`, `read_asset`, `update_asset` and `archive_asset`.

The site imports original JPEGs from `/app/data/assets/` on Nibrun. Approving a client also imports any remaining referenced originals into the owner's library. For local preview, place originals in the ignored `apps/web/data/assets/` directory. Back up the entire `data` directory together, including the SQLite database, object store and private authentication secret in `gmg-photos/`.

## Edit the site

| Change | Source |
| --- | --- |
| Italian and English copy | [content.ts](apps/web/frontend/src/content.ts) |
| Designs, sizes, stories and product links | [products.ts](apps/web/shared/products.ts) |
| Hero, craft photos and public URLs | [photos.ts](apps/web/shared/photos.ts) |
| Landing page, navigation and contacts | [site.tsx](apps/web/frontend/src/site.tsx) |
| Craft details and gallery | [craft.tsx](apps/web/frontend/src/craft.tsx) and [collection.tsx](apps/web/frontend/src/collection.tsx) |
| Routes | [routes](apps/web/frontend/src/routes) |
| Styling | [styles.css](apps/web/frontend/src/styles.css) |

Git and CI exclude image files.

The [asset adapter](apps/web/backend/src/repositories/photos/repository.ts) and [MCP routes](apps/web/backend/src/routes/mcp/controller.ts) use the pinned internal modules shipped by `@context-use/context-use`. Check the import mapping, storage, migrations and OAuth browser tests on upgrades. Only asset tools are registered. No public Context Use site, knowledge tools, face model or sync workers are mounted.

## Check and deploy

```sh
bun run check:all
bun run test
bun run build
bun run test:binary
bunx playwright install chromium
bun run test:browser --compiled
```

Open a pull request against `main`. CI generates temporary test photos and verifies the Linux executable with Chromium, including passkey enrollment, OAuth approval and denial, private upload and client revocation. The production environment allows only `main`. Successful pushes deploy the checked binary via GitHub OIDC and verify the live revision, both languages and every photo referenced by the build.
