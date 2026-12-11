## Getting Started

For a full walkthrough with a concrete Docker Compose example, see [docs/backend/local-docker-compose.md](../docs/backend/local-docker-compose.md).

### Quick start (Docker Compose Postgres and S3)

```bash
cp .env.example .env
# edit .env — see example below

docker compose up -d
npm install
npx prisma migrate dev
npx prisma generate
npm run db:seed          # optional
npm run start:dev        # http://localhost:3000
```

Example `.env` aligned with Compose:

```env
POSTGRES_USER=transcendance
POSTGRES_PASSWORD=transcendance
POSTGRES_DB=transcendance

DATABASE_URL=postgresql://transcendance:transcendance@localhost:5432/transcendance

MAX_POOL_CONNECTIONS=10
MIN_POOL_CONNECTIONS=2

JWT_SECRET_KEY=dev-only-change-me
NODE_ENV=development

AWS_BUCKET_NAME=transcendence-documents
AWS_S3_REGION=us-east-1
AWS_ACCESS_KEY_ID=transcendence-local
AWS_SECRET_ACCESS_KEY=transcendence-local-secret
AWS_S3_ENDPOINT=http://localhost:8333
```

Compose starts Postgres on `localhost:5432`, Adminer on `localhost:8081`, and SeaweedFS on `localhost:8333`. SeaweedFS creates the S3 bucket named in `AWS_BUCKET_NAME` on startup and stores objects in the `s3_volume` named volume.

## Environment Configuration

The backend service relies on environment variables to establish database connections, initialize containers, and manage security parameters.

Create a `.env` file in the root directory of the project. Below is the required structure, sectioned by the operational domain each variable controls:

POSTGRESQL CONTAINER INITIALIZATION
```env
POSTGRES_USER=user_name
POSTGRES_PASSWORD=user_password
POSTGRES_DB=database_name

DATABASE_URL=url
MAX_POOL_CONNECTIONS=number_of_concurrent connections
MIN_POOL_CONNECTIONS=number_of_idle connections

JWT_SECRET_KEY=JWT secret key

NODE_ENV=the node env

```

```POSTGRES_USER```: The username used to initialize the PostgreSQL database container.

```POSTGRES_PASSWORD```: The password assigned to the database user for authentication.

```POSTGRES_DB```: The name of the default database created upon container initialization.

```DATABASE_URL```: The connection string used by Prisma Client to connect to the PostgreSQL instance.
Format: postgresql://USER:PASSWORD@HOST:PORT/DATABASE

```MAX_POOL_CONNECTIONS```: Number of concurrent connections default is 10

```MIN_POOL_CONNECTIONS```: Number of allowed idle connections default is 2

```JWT_SECRET_KEY```: A secure cryptographic key used to sign and verify the integrity of the JWT tokens

```NODE_ENV```: Defines the envirement where the backedn servers runs: development or production

## Database & Prisma Setup

Once your environment variables are configured and your PostgreSQL container is running, you need to execute the database migrations and generate the Prisma Client. This ensures your database schema is up-to-date and your backend code has the correct TypeScript/JavaScript types to interact with it.

### 1. Apply Migrations

Run the following command to execute the existing migration files against your database. This will create the necessary tables and relationships defined in your `prisma/schema.prisma` file.

```bash
npx prisma migrate dev
```

### 2. Generate Prisma Client

After the database schema is updated, generate the Prisma Client. This reads your Prisma schema and generates a tailored query builder inside node_modules/@prisma/client for your backend code to use.

```bash
npx prisma generate
```

### 3. Seed Development Users

Populate the database with 3 internals, 3 counselors, and 3 patients (password: `Password123!`):

```bash
npm run db:seed
```
