# GMG Seta

[Website](https://gmgseta-7fvmjn.nibrun.app) · [English](https://gmgseta-7fvmjn.nibrun.app/?lang=en) · [Deployments](https://github.com/massimoalbarello/gmgseta/actions/workflows/deploy.yml)

Built on the [Bun full-stack template](https://github.com/massimoalbarello/bun-full-stack-template). The custom React site uses TanStack Router and renders the selected language on the server for each visit. Elysia serves images from Context Use on the persistent volume. No face model, sync workers or visitor tracking run.

## Run locally

Use Bun 1.4.0 and Node 24. From the repository root, run `bun install --frozen-lockfile`, then `bun run dev` and open [localhost:5173](http://localhost:5173). To preview the layout with disposable sample images on separate ports, run `bun run dev:isolated`.

## Publish pictures

Uploads are private. Ask an approved MCP client to add the photo to a website collection using `update_resource_collections`. Set the four text properties on the photo in that collection. Both titles (`title-it`, `title-en`) and descriptions (`text-it`, `text-en`) must contain text for the photo to appear. Each collection can use different copy for the same file.

| Collection | Where the photo appears |
| --- | --- |
| `homepage-gallery` | One card per scarf. Open a card to browse all its pictures. |
| `homepage-hero` | The first eligible photo appears at the top of the page. |
| `homepage-craft` | One tab per photo in the craftsmanship section. |

Two optional properties control the layout.

- `order` is a text field sorted numerically, lowest first. Leave gaps like `10`, `20`, `30` so you can insert a photo at `15`. Blank or invalid values follow numbered photos. Ties show the newest upload first.
- `scarf-id` groups photos in `homepage-gallery`. Give the front, back and hem the same ID, such as `hot-air-balloons`, and orders `10`, `11` and `12`. The first picture supplies the cover, card position and card copy. Each picture keeps its own title and description inside the card. Leave the ID blank for a standalone picture.

For example, ask your client to “Add this detail to Burgundy Blossom in homepage-gallery. Use scarf-id collection-blossom, order 11, title-it Orlo, text-it Un bordo cucito a mano, title-en Hem and text-en A hand-sewn edge.” The original has order 10 and stays on the cover.

Changes appear on the next page load without a deployment. To unpublish, set that collection's membership to `null`. Remove the photo from every website collection before archiving it. The original catalogue appears until the first client approval initializes the collections. Reconnecting preserves edits and empty collections.

## Connect an MCP client

1. On a new installation, set `ADMIN_SETUP_CODE` to a random secret of at least 32 characters in the [Nibrun app settings](https://app.nibrun.com/apps/01a1b740-e917-75fd-bffe-729f7ea6d20f) or the ignored `apps/web/.env` locally. Without it, the public site works and the first passkey cannot be registered.
2. Visit [the admin page](https://gmgseta-7fvmjn.nibrun.app/admin) or [localhost](http://localhost:5173/admin). Enter the setup code and create a passkey. Remove the setting after enrollment. Context Use has one owner for this library. Keep the passkey recoverable. The code cannot sign in or reset an existing owner.
3. Copy the server URL from **MCP connections**. Add it as a remote OAuth server in your client. The production URL is `https://gmgseta-7fvmjn.nibrun.app/mcp`. Use a client supporting the MCP 2026-07-28 protocol and HTTP file transfers.
4. Sign in with the passkey, verify the client and return address, give the connection a unique name and approve. Each client can be revoked independently from `/admin`.

## Add a photo

Ask the connected client to upload the file with a descriptive name. Context Use's `create_asset_upload` returns the single-use upload request. The client sends the raw bytes with the supplied headers and returns the asset's `readableId`. There is no separate site upload key. Keep transfer headers private.

Use a JPEG, PNG or WebP up to 10 MiB and 20 megapixels. The server converts it to JPEG. Use `list_collections` and `query_collection` to find existing scarf IDs and positions before publishing.

The site imports original JPEGs from `/app/data/assets/` on Nibrun. Approving a client also imports any remaining referenced originals into the owner's library. For local preview, place originals in the ignored `apps/web/data/assets/` directory. Back up the entire `data` directory together, including the SQLite database, object store and private authentication secret in `gmg-photos/`.

## Edit the site

| Change | Source |
| --- | --- |
| Site copy and initial craft descriptions | [content.ts](apps/web/shared/content.ts) |
| Original scarf IDs, initial stories, sizes and shop links | [products.ts](apps/web/shared/products.ts) |
| Original photo IDs and public URLs | [photos.ts](apps/web/shared/photos.ts) |
| Landing page, navigation and contacts | [site.tsx](apps/web/frontend/src/site.tsx) |
| Craft details and gallery | [craft.tsx](apps/web/frontend/src/craft.tsx) and [collection.tsx](apps/web/frontend/src/collection.tsx) |
| Routes | [routes](apps/web/frontend/src/routes) |
| Styling | [styles.css](apps/web/frontend/src/styles.css) |

Git and CI exclude image files.

The [asset adapter](apps/web/backend/src/repositories/photos/repository.ts) and [MCP routes](apps/web/backend/src/routes/mcp/controller.ts) use the pinned internal modules shipped by `@context-use/context-use`. Check the import mapping, storage, migrations and OAuth browser tests on upgrades. Only asset and collection tools are registered. No public Context Use site, knowledge tools, face model or sync workers are mounted.

## Check and deploy

```sh
bun run check:all
bun run test
bun run build
bun run test:binary
bunx playwright install chromium
bun run test:browser --compiled
```

Open a pull request against `main`. CI generates temporary test photos and verifies the Linux executable with Chromium, including passkey enrollment, OAuth approval and denial, private upload, bilingual publishing, ordering, grouping, removal and client revocation. The production environment allows only `main`. Successful pushes deploy the checked binary via GitHub OIDC and verify the live revision, both languages and every photo currently displayed.
