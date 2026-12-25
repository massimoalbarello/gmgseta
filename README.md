# GMG Seta

[Website](https://gmgseta-7fvmjn.nibrun.app) · [English](https://gmgseta-7fvmjn.nibrun.app/?lang=en) · [Deployments](https://github.com/massimoalbarello/gmgseta/actions/workflows/deploy.yml)

Built on the [Bun full-stack template](https://github.com/massimoalbarello/bun-full-stack-template). The custom React site uses TanStack Router and pre-renders both languages. TanStack Query, Form and Eden connect the photo manager to Elysia. Context Use stores photos on disk. No face model, sync workers or visitor tracking run.

## Run locally

Use Bun 1.4.0 and Node 24. From the repository root, run `bun install --frozen-lockfile`, then `bun run dev` and open [localhost:5173](http://localhost:5173). To preview the layout with disposable sample images on separate ports, run `bun run dev:isolated`.

## Manage photography

1. Set `ASSET_MANAGER_TOKEN` to a random secret of at least 32 characters in the server environment. Use the [Nibrun app settings](https://app.nibrun.com/apps/01a1b740-e917-75fd-bffe-729f7ea6d20f) for production or an ignored `apps/web/.env` locally. Keep it out of Git, Vite variables and URLs. Without it, the manager API rejects all access.
2. Open `/manage` over HTTPS or local development on localhost and enter the token. Access lasts until sign-out or reload. Rotate the token on the server to revoke it.
3. Choose a position, select a JPEG, PNG or WebP up to 10 MiB and 20 megapixels, and choose **Publish photo**. This changes the public image immediately. Use **Previous versions** to restore an earlier photo. Review the matching alt text and dimensions when changing the subject.

A fresh store starts empty. For the original site, put the existing JPEGs in `apps/web/data/assets/` locally. The deployed Nibrun volume already has them under `/app/data/assets/`. The first request for a known, empty position imports its matching JPEG. Subsequent requests use Context Use, including after a restart. Missing positions return 404. Uploading through the manager also fills an empty position.

Back up the entire `data` directory together. It contains the original files and `gmg-photos/` with the SQLite database and object store. On Nibrun the directory is `/app/data`. A Git revert rolls back code only. Restore photo versions separately.

## Edit the site

| Change | Source |
| --- | --- |
| Italian and English copy | [content.ts](apps/web/frontend/src/content.ts) |
| Designs, sizes, stories and product links | [products.ts](apps/web/frontend/src/products.ts) |
| Image positions and permanent URLs | [photos.ts](apps/web/shared/photos.ts) |
| Landing page, navigation and contacts | [site.tsx](apps/web/frontend/src/site.tsx) |
| Craft details and gallery | [craft.tsx](apps/web/frontend/src/craft.tsx) and [collection.tsx](apps/web/frontend/src/collection.tsx) |
| Routes | [routes](apps/web/frontend/src/routes) |
| Styling | [styles.css](apps/web/frontend/src/styles.css) and [manage.css](apps/web/frontend/src/manage.css) |

To add a position, register a stable name, use it in the layout and upload its photo. Keep collection copy and browser assertions aligned with the number of designs. Git and CI exclude image files.

The [asset adapter](apps/web/backend/src/repositories/photos/repository.ts) uses the internal asset modules shipped by `@context-use/context-use`, following [Nexus](https://github.com/massimoalbarello/context-use-nexus-example). Keep the exact package version pinned. Check the import mapping, migrations, storage layout and restart tests on upgrades. Only registered current images are public. The Context Use app and its other APIs are never mounted.

## Check and deploy

```sh
bun run check:all
bun run test
bun run build
bun run test:binary
bunx playwright install chromium
bun run test:browser --compiled
```

Open a pull request against `main`. CI generates temporary test photos and verifies the Linux executable with Chromium, including uploading and restoring a photo. The production environment allows only `main`. Successful pushes deploy the checked binary via GitHub OIDC and verify the live revision, both languages and the hero image.
