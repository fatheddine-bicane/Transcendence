# Local backend with Docker Compose Postgres and S3

Run the Nest API against Postgres and SeaweedFS from `backend/docker-compose.yml`.

## Prerequisites

- Node.js (same major as the project)
- Docker + Docker Compose
- Working directory: `backend/`

## 1. Configure `.env`

```bash
cp .env.example .env
```

Use values that match the Compose service. Example:

```env
# postgres container (read by docker compose)
POSTGRES_USER=transcendance
POSTGRES_PASSWORD=transcendance
POSTGRES_DB=transcendance

# Prisma / Nest connection string (host port published by compose)
DATABASE_URL=postgresql://transcendance:transcendance@localhost:5432/transcendance

MAX_POOL_CONNECTIONS=10
MIN_POOL_CONNECTIONS=2

JWT_SECRET_KEY=dev-only-change-me
NODE_ENV=development

# S3 credentials for local SeaweedFS
AWS_BUCKET_NAME=transcendence-documents
AWS_S3_REGION=us-east-1
AWS_ACCESS_KEY_ID=transcendence-local
AWS_SECRET_ACCESS_KEY=transcendence-local-secret
AWS_S3_ENDPOINT=http://localhost:8333
```

`DATABASE_URL` must use the same user, password, and database as `POSTGRES_*`. Host is `localhost` and port is `5432` because Compose maps the container port to the host.

## 2. Start Postgres and S3

From `backend/`:

```bash
docker compose up -d
```

This starts:

| Service  | URL / port              | Purpose              |
| -------- | ----------------------- | -------------------- |
| `db`     | `localhost:5432`        | PostgreSQL 18        |
| `adminer`| http://localhost:8081   | DB UI (optional)     |
| `s3`     | `localhost:8333`        | S3-compatible document storage |

SeaweedFS creates `AWS_BUCKET_NAME` on startup if the bucket is missing. The named volume `s3_volume` keeps stored objects across container restarts. To start only the S3 service and list its buckets, run these commands from `backend/`. [SeaweedFS quick start](https://github.com/seaweedfs/seaweedfs/wiki/Quick-Start-with-weed-mini)

```bash
docker compose up -d --wait s3
printf '%s\n' 's3.bucket.list' | docker compose exec -T s3 weed shell
```


Check that Postgres is up:

```bash
docker compose ps
```

In Adminer, connect with:

- System: **PostgreSQL**
- Server: **db** (Compose service name; from the host you can also use `localhost`)
- Username / password / database: the `POSTGRES_*` values from `.env`

## 3. Install, migrate, generate

```bash
npm install
npx prisma migrate dev
npx prisma generate
```

## 4. Seed (optional)

Creates 3 internals, 3 counselors, and 3 patients. Shared password: `Password123!`.

```bash
npm run db:seed
```

Example logins:

- `internal1@example.com`
- `counselor1@example.com`
- `patient1@example.com`

## 5. Run the API

```bash
npm run start:dev
```

Nest loads `.env` and watches for changes. Default API base: `http://localhost:3000`.

When the API runs in a container on the same Compose network, set `AWS_S3_ENDPOINT=http://s3:8333` for server-side S3 calls and `AWS_S3_PUBLIC_ENDPOINT=http://localhost:8333` for browser-facing presigned URLs. Both addresses reach the same bucket. The S3 container uses `CORS_ORIGINS` for browser upload and download requests.

## Useful commands

```bash
# stop containers (keeps volume / data)
docker compose stop

# stop and remove containers (keeps named volume)
docker compose down

# remove the PostgreSQL and S3 data volumes as well
docker compose down -v

# re-seed after a reset
npx prisma migrate dev
npm run db:seed
```

## Troubleshooting

- **Connection refused on `5432`:** wait for Postgres to finish starting (`docker compose logs db`), or confirm nothing else is bound to that port.
- **Auth failed / unknown database:** `.env` `POSTGRES_*` must match `DATABASE_URL`. An existing PostgreSQL volume keeps the credentials it was initialized with. Use the existing credentials or recreate the PostgreSQL volume if you intend to reset the database.
- **Adminer “Unable to connect” with server `localhost`:** from inside the Adminer container, use server name `db` (the Compose service name).
