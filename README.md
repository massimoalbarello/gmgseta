# GMG Seta

[Website](https://gmgseta-7fvmjn.nibrun.app) · [English](https://gmgseta-7fvmjn.nibrun.app/?lang=en) · [Deployments](https://github.com/massimoalbarello/gmgseta/actions/workflows/deploy.yml)

Built on the [Bun full-stack template](https://github.com/massimoalbarello/bun-full-stack-template). The custom React site uses TanStack Router and pre-renders both languages. Elysia serves images from Context Use on the persistent volume. No face model, sync workers or visitor tracking run.

## Run locally

Use Bun 1.4.0 and Node 24. From the repository root, run `bun install --frozen-lockfile`, then `bun run dev` and open [localhost:5173](http://localhost:5173). To preview the layout with disposable sample images on separate ports, run `bun run dev:isolated`.

## Choose pictures

- In [products.ts](apps/web/shared/products.ts), each scarf has a `photo`, dimensions, copy and a shop link. Move a whole entry to change the collection order. The card and its detail view share the same product.
- In [photos.ts](apps/web/shared/photos.ts), `heroPhoto` sets the opening image. Each craft tab has its own `photo` and size. Check the dimensions and both languages’ alt text when changing a subject.
- Only named photos referenced by the deployed code are public. Upload order has no effect. Revert the code change to return to a previous selection.

## Add a photo

Set `ASSET_MANAGER_TOKEN` to a random secret of at least 32 characters in the [Nibrun app settings](https://app.nibrun.com/apps/01a1b740-e917-75fd-bffe-729f7ea6d20f) or an ignored `apps/web/.env` locally. Keep it out of Git, Vite variables and URLs. Without it, the asset API rejects access and the site still serves its photos.

With the matching token in your shell environment, list assets or upload a JPEG, PNG or WebP up to 10 MiB and 20 megapixels. The API returns up to 100 names at a time. Use `?offset=100` for the next page.

```sh
SITE=https://gmgseta-7fvmjn.nibrun.app
curl -fsS -H "Authorization: Bearer $ASSET_MANAGER_TOKEN" "$SITE/api/photos"
curl -fsS -H "Authorization: Bearer $ASSET_MANAGER_TOKEN" \
  -F file=@/path/to/scarf.jpg "$SITE/api/photos/portals-closeup"
```

Upload under a new name such as `portals-closeup` **before** referencing it in a pull request. Names use lowercase letters, digits and hyphens. The API converts uploads to JPEG and rejects attempts to change an existing file or claim a deployed name. For local preview, place a matching JPEG in the ignored `apps/web/data/assets/` directory.

On first access, the site imports matching originals from `/app/data/assets/` on Nibrun. A missing file returns 404. Back up the entire `data` directory together, including `gmg-photos/` with the Context Use SQLite database and object store.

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

The [asset adapter](apps/web/backend/src/repositories/photos/repository.ts) uses the internal asset modules shipped by `@context-use/context-use`, following [Nexus](https://github.com/massimoalbarello/context-use-nexus-example). Keep the exact package version pinned. Check the import mapping, migrations, storage layout and restart tests on upgrades. The Context Use app and its other APIs are never mounted.

## Check and deploy

```sh
bun run check:all
bun run test
bun run build
bun run test:binary
bunx playwright install chromium
bun run test:browser --compiled
```

Open a pull request against `main`. CI generates temporary test photos and verifies the Linux executable with Chromium, including a private upload that must leave the page unchanged. The production environment allows only `main`. Successful pushes deploy the checked binary via GitHub OIDC and verify the live revision, both languages and every photo referenced by the build.
