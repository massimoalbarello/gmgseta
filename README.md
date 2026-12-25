# GMG Seta

[Website](https://gmgseta-7fvmjn.nibrun.app) · [English](https://gmgseta-7fvmjn.nibrun.app/?lang=en) · [Deployments](https://github.com/massimoalbarello/gmgseta/actions/workflows/deploy.yml)

Built on the [Bun full-stack template](https://github.com/massimoalbarello/bun-full-stack-template). The custom React site uses TanStack Router and renders the selected language on the server for each visit. Elysia serves images from Context Use on the persistent volume. No face model, sync workers or visitor tracking run.

## Run locally

Use Bun 1.4.0 and Node 24. From the repository root, run `bun install --frozen-lockfile`, then `bun run dev` and open [localhost:5173](http://localhost:5173). To preview the layout with disposable sample images on separate ports, run `bun run dev:isolated`.

## Edit the homepage with Context Use

The first MCP client approval prepares four collections with the original photographs. The custom TanStack interface uses the same four collections for Pages and Assets. Each membership has its own properties. Changes appear on the next page load.

| Collection | Default photo role | Additional photo role |
| --- | --- | --- |
| `homepage-hero` | `cover` for the opening photo | `footer` for the 3:1 illustrated scarf with the curved copyright |
| `homepage-craft` | `detail` creates a craftsmanship tab | `studio` shows the team, archive or workshop in the atelier |
| `homepage-bespoke` | `project` shows a step of a custom project | |
| `homepage-gallery` | `scarf` adds a design or another view of it | `boutique` shows the shop with directions |

### Editorial Pages

Create a separate Page for each translation. Write a short H1 and one paragraph of up to 280 characters. Use `update_resource_collections` to place the Page in its collection with `role` set to `intro` and `language` set to `it` or `en`. The site selects the first eligible Page for each section and language by order. The public response exposes the title and plain text excerpt. It omits raw Markdown, links, later paragraphs, private identifiers and revision history. Keep private notes in separate Pages.

To edit, read the current Page and use its revision number with `update_knowledge_page`. For Page writes, obtain `guide_version` from `read_hypermedia_curation_guide`. Changes to a placed Page are public. Removing it reveals the next matching Page or the built-in copy. Navigation, contact details, directions and interface labels stay in Git.

### Photography

Upload privately first. Ask the client to publish with `update_resource_collections`, supplying `title-it`, `text-it`, `title-en` and `text-en` on the membership. All four must contain text. Set `role` for placements such as `studio` or `boutique`. An asset can belong to several collections with different captions. The site uses each asset once in the table order above. Removing the first placement can reveal the next.

- `order` sorts numerically, lowest first. Leave gaps like `10`, `20`, `30` to insert a member at `15`. Blank or invalid values follow numbered members. Ties show the newest first.
- `group-id` groups photos within a collection. In the gallery, give the front, back and hem the same ID. The first photo supplies the cover, card position and card copy. In bespoke, give the drawing, print, finished scarf and packaging one ID such as `wedding-flora` to show a single project in order. Leave the ID blank for standalone pictures.

Ask your client to “Add this detail to Burgundy Blossom in homepage-gallery. Use group-id collection-blossom, order 11, title-it Orlo, text-it Un bordo cucito a mano, title-en Hem and text-en A hand-sewn edge.” The original has order 10 and stays on the cover.

Set a membership to `null` to remove it. Remove a photo from every website collection before archiving it. Reconnecting preserves edits and empty collections.

## Connect an MCP client

1. On a new installation, set `ADMIN_SETUP_CODE` to a random secret of at least 32 characters in the [Nibrun app settings](https://app.nibrun.com/apps/01a1b740-e917-75fd-bffe-729f7ea6d20f) or the ignored `apps/web/.env` locally. Without it, the public site works and the first passkey cannot be registered.
2. Visit [the admin page](https://gmgseta-7fvmjn.nibrun.app/admin) or [localhost](http://localhost:5173/admin). Enter the setup code and create a passkey. Remove the setting after enrollment. Context Use has one owner for this library. Keep the passkey recoverable. The code cannot sign in or reset an existing owner.
3. Copy the server URL from **MCP connections**. Add it as a remote OAuth server in your client. The production URL is `https://gmgseta-7fvmjn.nibrun.app/mcp`. Use a client supporting the MCP 2026-07-28 protocol and HTTP file transfers.
4. Sign in with the passkey, verify the client and return address, give the connection a unique name and approve. Each client can be revoked independently from `/admin`.

## Add a photo

Ask the connected client to upload the file with a descriptive name. Context Use's `create_asset_upload` returns the single-use upload request. The client sends the raw bytes with the supplied headers and returns the asset's `readableId`. There is no separate site upload key. Keep transfer headers private.

Use a JPEG, PNG or WebP up to 10 MiB and 20 megapixels. The server converts it to JPEG. Use `list_collections` and `query_collection` to find existing group IDs and positions before publishing.

Context Use stores the published photos on the persistent Nibrun volume. For a fresh installation, supply the original JPEGs as `/app/data/assets/<photo-id>.jpg` or restore the complete data backup. Missing originals are never fetched from another server. Approving a client also imports any remaining referenced originals into the owner's library. For local preview, place originals in the ignored `apps/web/data/assets/` directory. Back up the entire `data` directory together, including the SQLite database, object store and private authentication secret in `gmg-photos/`.

## Edit the site

| Change | Source |
| --- | --- |
| Interface labels, fallback copy and initial craft descriptions | [content.ts](apps/web/shared/content.ts) |
| Original scarf IDs, initial stories and sizes | [products.ts](apps/web/shared/products.ts) |
| Original photo IDs and public URLs | [photos.ts](apps/web/shared/photos.ts) |
| Landing page, navigation and contacts | [site.tsx](apps/web/frontend/src/site.tsx) |
| Atelier, bespoke projects and boutique | [editorial.tsx](apps/web/frontend/src/editorial.tsx) |
| Craft details and gallery | [craft.tsx](apps/web/frontend/src/craft.tsx) and [collection.tsx](apps/web/frontend/src/collection.tsx) |
| Routes | [routes](apps/web/frontend/src/routes) |
| Styling | [styles.css](apps/web/frontend/src/styles.css) |

Git and CI exclude image files.

The [asset adapter](apps/web/backend/src/repositories/photos/repository.ts) and [MCP routes](apps/web/backend/src/routes/mcp/controller.ts) use the pinned internal modules shipped by `@context-use/context-use`. Check the import mapping, storage, migrations and OAuth browser tests on upgrades. Only Page, Asset and collection tools are registered. No public Context Use site, face model or sync workers are mounted.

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
