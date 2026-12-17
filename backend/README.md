## Getting Started

For a full walkthrough with a concrete Docker Compose example, see [docs/backend/local-docker-compose.md](../docs/backend/local-docker-compose.md).

### Quick start (Docker Compose Postgres and S3)

Run these commands from `backend/`.

```bash
cp .env.example .env
# edit .env — see example below

docker compose up -d
npm install
npx prisma migrate dev --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
npm run db:seed -- --config prisma7.config.ts  # optional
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
npx prisma migrate dev --config prisma7.config.ts
```

### 2. Generate Prisma Client

After the database schema is updated, generate the Prisma Client in `src/generated/prisma`.

```bash
npx prisma generate --config prisma7.config.ts
```

### 3. Seed Development Users

Populate the database with 3 internals, 3 counselors, and 3 patients (password: `Password123!`):

```bash
npm run db:seed -- --config prisma7.config.ts
```

## Counselor Approval API

New counselor accounts start in `PENDING` with an empty feedback history. Internal staff can browse the pending queue, look up an application, and review it. Each review adds a feedback entry. When the counselor resubmits, the application returns to the pending queue with its feedback history intact.

### Endpoints

All routes require an access token from `POST /auth/sign-in` in the `Authorization: Bearer <accessToken>` header.

| Method and route | Required role | Behavior |
| --- | --- | --- |
| `GET /approved/pending` | Internal | Lists pending applications in signup order, oldest first. Each record includes `review_status` and `review_feedback`. |
| `GET /approved/me` | Counselor | Returns the signed-in counselor’s `review_status` and `review_feedback`, oldest first. Before the first review, feedback is an empty array. |
| `GET /approved/:id` | Internal | Returns a counselor record with `review_status`, the `review_feedback` array, and basic account details. |
| `PATCH /approved/:id/review` | Internal | Reviews a `PENDING` application. Requires `status` and `feedback` in the JSON body. |
| `PATCH /approved/resubmit` | Counselor | Moves the signed-in counselor's application from `RESUBMIT` to `PENDING`. Send an empty body. |

Use the top-level `id` returned by `GET /approved/pending` for both `:id` routes. The resubmit route looks up the application using the signed-in user's ID from the token.

### Implementation

- The controller defines the routes, applies role requirements, and parses numeric counselor IDs. The review DTO accepts `APPROVED`, `REJECTED`, or `RESUBMIT` and requires a non-empty string for `feedback`. See [ApprovedController](src/approved/approved.controller.ts) and [ReviewCounselorDto](src/approved/dto/review-counselor.dto.ts).
- The service trims and appends feedback in the same update that records the review decision. Each Prisma update checks the current status as part of the write, so a pending application can receive one decision per review cycle. See [ApprovedService](src/approved/approved.service.ts).
- The database stores the current decision in `review_status` and feedback entries in `review_feedback`, ordered oldest first. The migration converts existing feedback to the first array entry and uses an empty array where there was no feedback. See the [Prisma schema](prisma/schema.prisma) and [feedback history migration](prisma/migrations/20261212151742_preserve_counselor_review_feedback/migration.sql).

### Manual test in Postman

Start the backend using the local setup above. The examples use `http://localhost:3000` and the seeded development accounts. Choose a counselor whose current status is `PENDING`.

1. Send `POST http://localhost:3000/auth/sign-in` with **Body → raw → JSON** and the internal account credentials.

   ```json
   {
     "email": "internal1@example.com",
     "password": "Password123!"
   }
   ```

   Repeat with `counselor1@example.com` or another pending counselor account. Copy the `accessToken` value from each response. Postman adds the `Bearer` prefix when you paste a token into **Auth → Bearer Token**.

2. Send `GET http://localhost:3000/approved/pending` with **Auth → Bearer Token** and the internal token. Find the counselor by `users.email` and copy the top-level `id`.
3. Send `PATCH http://localhost:3000/approved/:id/review` with the internal token. Replace `:id` with the copied ID. Select **Body → raw → JSON** and send the following body.

   ```json
   {
     "status": "RESUBMIT",
     "feedback": "Please upload a clearer copy of your license."
   }
   ```

   Expect `200 OK` with `counselorId`, `status: "RESUBMIT"`, and the saved `feedback`.

4. Send `GET http://localhost:3000/approved/me` with the counselor token and **Body → none**. Expect `200 OK`, `review_status` set to `RESUBMIT`, and the saved feedback at the end of `review_feedback`. The first review is at index `0`. Repeat with a patient token to check for `403 Forbidden`, then remove the token to check for `401 Unauthorized`.
5. Send `PATCH http://localhost:3000/approved/resubmit` with **Auth → Bearer Token** and the counselor token. Select **Body → none**. Expect `200 OK` with `status: "PENDING"`.
6. Send `GET http://localhost:3000/approved/:id` with the internal token. Confirm that `review_status` is `PENDING` and `review_feedback` still contains the license feedback. Send another review with different feedback, then check the record again to confirm that both entries are present in order.

| Response | Cause |
| --- | --- |
| `400 Bad Request` | The counselor ID or review body is invalid. |
| `401 Unauthorized` | The access token is missing, invalid, or expired. Copy a fresh `accessToken` into Postman's Bearer Token field. |
| `403 Forbidden` | The signed-in account has the wrong role, or a `REJECTED` counselor tried to resubmit. |
| `404 Not Found` | The counselor record does not exist. |
| `409 Conflict` | The application is outside the required status. Review requires `PENDING`, and resubmit requires `RESUBMIT`. |
