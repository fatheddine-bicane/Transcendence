# Local Docker Compose with HTTPS

Run the full stack (`db`, `redis`, `mailpit`, `s3`, `migrate`, `backend`, `web`, `internal`, and Caddy `proxy`) from the repository root [`docker-compose.yml`](../../docker-compose.yml).

## Prerequisites

- Docker Engine + Docker Compose plugin
- `make` (optional)
- Working directory: repository root

## 1. Configure `.env`

Copy the root example file (if `.env` is missing, `make` copies it automatically):

```bash
cp .env.example .env
```

## 2. Build and start the stack

```bash
make
```

Or directly:

```bash
docker compose up --build
```

`migrate` automatically runs `npx prisma migrate deploy` and `npx tsx prisma/seed-system.ts` before `backend` starts.

## 3. Access the apps (HTTPS)

Caddy (`proxy`) terminates local HTTPS (`tls internal`) and exposes:

| Service    | URL                         | Purpose                     |
| ---------- | --------------------------- | --------------------------- |
| `web`      | `https://app.localhost`     | Patient & counselor portal  |
| `internal` | `https://internal.localhost`| Staff / admin portal        |
| `backend`  | `https://api.localhost`     | NestJS API & Socket.IO      |
| `s3`       | `https://s3.localhost`      | SeaweedFS S3 object storage |
| `mailpit`  | `http://localhost:8025`     | Dev email inbox             |

Accept the local self-signed certificate in your browser on first visit to `https://app.localhost`, `https://api.localhost`, and `https://s3.localhost`.

## 4. Seed demo data or an admin user (optional)

Demo users (`Password123!`):

```bash
docker compose run --rm migrate npx prisma db seed --config prisma7.config.ts
```

Admin user:

```bash
docker compose run --rm \
  -e ADMIN_EMAIL=admin@nafscare.casa \
  -e ADMIN_PASSWORD='Password123!' \
  migrate npx tsx prisma/seed-admin.ts
```

## 5. Stop / reset

```bash
make compose-down       # stop containers
make compose-down-wipe  # stop containers and remove volumes
```
