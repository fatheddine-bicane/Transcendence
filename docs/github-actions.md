# GitHub Actions

CI for pull requests targeting `develop`. Path filters run only the jobs that match changed areas (`backend/**` or `frontend/**`). Concurrent runs on the same ref cancel older ones.

## Layout

| Path | Role |
| --- | --- |
| `.github/workflows/build-staging.yaml` | PR workflow: detect changes → lint → build (and backend tests) |
| `.github/workflows/publish-images-staging.yaml` | Push to `develop` (`backend/**`, `frontend/**`): build & push `:staging` + `:sha-<short>` images to GHCR |
| `.github/workflows/deploy-staging.yaml` | Auto-deploys on `Publish images (staging)` success, `develop` pushes to `infra/k8s/apps/**`, or `workflow_dispatch` (optional `image_tag`) |
| `.github/workflows/publish-images-prod.yaml` | Push to `main` (`backend/**`, `frontend/**`): build & push `:prod` + `:sha-<short>` images to GHCR |
| `.github/actions/setup-backend` | Node + `npm ci` for `backend/` |
| `.github/actions/setup-frontend` | Node + npm 11 + `npm ci` for `frontend/` |

## Workflow: Build staging

**Trigger:** `pull_request` → `develop`

### `detect-changes`

Uses `dorny/paths-filter` and sets outputs:

- `backend` — any change under `backend/**`
- `frontend` — any change under `frontend/**`

Downstream jobs use those outputs as `if` guards.

### Backend (when `backend` is true)

1. **`lint-backend`** — Prettier check on `src` / `test`, then `npm run lint`
2. **`build-backend`** (after lint) — `prisma generate`, `npm run build`, `npm test`

Both use `./.github/actions/setup-backend`.

### Frontend (when `frontend` is true)

1. **`lint-frontend`** — Turborepo remote cache setup, then `npm run lint` (`turbo run lint`)
2. **`build-frontend`** (after lint) — same cache setup, then `npm run build` (`turbo run build`) with `API_URL=http://localhost:3000` (listed in `frontend/turbo.json` `env` so cache keys stay correct)

Both use `./.github/actions/setup-frontend` and `rharkor/caching-for-turbo`.

## Composite actions

### `setup-backend`

- Node **24.22.x** via `actions/setup-node`
- Caches npm’s download cache from `backend/package-lock.json` (`cache: npm`)
- Runs `npm ci` in `backend/`

### `setup-frontend`

- Same Node major as backend
- Caches npm from `frontend/package-lock.json`
- Installs **npm 11.20.0** globally (matches `frontend/package.json` `devEngines.packageManager`; Node 24 ships an older npm)
- Runs `npm ci` in `frontend/`

`npm ci` still runs every job; the Actions cache only speeds package downloads when the lockfile is unchanged. It does not restore `node_modules` as a blob.

## Caching

Both npm and Turborepo remote caching use **GitHub Actions Cache** (not Artifacts). They share the same repo-wide storage pool and policies.

### GitHub Actions Cache (shared limits)

| | Default | Notes |
| --- | --- | --- |
| **Size** | **10 GB** per repository (free) | Over that, least-recently-used entries are evicted. Admins can raise the limit (usage beyond 10 GB is billed on eligible plans). |
| **Retention** | Evicted if **not accessed for 7 days** | Configurable in repo Settings → Actions → General (up to 90 days public / 365 private, plan permitting). Accessing a cache resets the clock. |
| **Upload rate** | ~**200 cache writes / minute** | Relevant for large monorepos writing many turbo artifacts. |
| **Cost** | Free within the 10 GB / 7-day defaults | No Vercel billing for our setup. |

**Branch / PR scope**

- A run can restore caches from: its **own branch**, the **base branch** (for PRs), and usually the **default branch**.
- Sibling PR branches do **not** share each other’s caches.
- Caches created on a `pull_request` run are scoped to that PR’s merge ref (`refs/pull/.../merge`). Later pushes / re-runs on the **same PR** can reuse them; other PRs and the base branch cannot restore that PR’s writes.
- Because this workflow only runs on PRs to `develop`, turbo/npm cache warmth across different PRs depends on whatever the base/default branch has already written (we do not currently have a `push` to `develop` job that warms a shared base cache).

### npm dependencies

Handled inside the setup composites (`actions/setup-node` → `cache: npm`). Keyed by the relevant `package-lock.json`.

Stores the npm **download cache** (`~/.npm`), not `node_modules`. `npm ci` still runs every job.

### Turborepo remote cache (frontend only)

`rharkor/caching-for-turbo@v2.5.2` runs before `turbo` in lint and build:

1. Starts a local remote-cache API on the runner
2. Exports `TURBO_API`, `TURBO_TOKEN`, and `TURBO_TEAM`
3. Stores task artifacts in **GitHub Actions cache** (no Vercel account)

Unchanged Turborepo tasks can replay from that cache on later pushes to the same PR (subject to the scope rules above). `turbo.json` must not set `"remoteCache": { "enabled": false }`.

`use-relative-cache-path: true` keeps cache keys stable across runners with different temp directories.

This is **not** Turbopack’s filesystem cache (`.next/cache`). We do not persist `.next/cache` in CI; when a `build` task misses and `next build` runs, Turbopack starts cold. Most CI wins come from skipping whole turbo tasks.

## What is not covered yet

- Automated production deploy workflow (`deploy-prod`)
- Backend Turborepo (backend is a single package; no turbo remote cache step)
- Local developer use of the same remote cache (CI-only today)
