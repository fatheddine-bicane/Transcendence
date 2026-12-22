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

## Change your password

Send `PATCH /auth/change-password` with a normal sign-in bearer token. Use the two fields below in the JSON body.

```json
{
  "currentPassword": "ExampleCurrent@2026",
  "newPassword": "ExampleNew@2026"
}
```

A successful change returns `204 No Content`. A wrong current password returns `400 Bad Request` and leaves the account unchanged. Existing sessions stay signed in. The invited-staff flow still uses `POST /auth/change-password` with its temporary password-change token.

## My profile API

Patients, counselors and internal staff can manage their own profile with an access token from sign-in or signup. Send `Authorization: Bearer <accessToken>` on each request. The server gets the account ID from the token.

| Request | Success | If the profile is missing |
| --- | --- | --- |
| `GET /profiles/me` | `200` with the saved profile | `404` |
| `POST /profiles/me` | `201` with the new profile | Creates it |
| `PATCH /profiles/me` | `200` with the updated profile | `404` |

Start with `GET`. Signup can leave the profile empty, while saving patient preferences or submitting a counselor application can create it. Use `POST` with `{}` to keep the signup names and create a blank profile. A second create returns `409` and leaves the account and profile unchanged.

Patients, internal staff and counselors awaiting approval can write `firstName`, `lastName`, `bio` and `gender`. Approved counselors follow the rules below. Names are trimmed and must contain 1–150 characters. The biography accepts 1–2,000 characters after trimming. Gender accepts `FEMALE`, `MALE` or `OTHER`. Send `null` to clear the biography or gender. An empty patch or an unexpected field returns `400`.

For example, this `PATCH /profiles/me` body changes the first name and clears the biography. Omitted fields keep their values.

```json
{
  "firstName": "Alex",
  "bio": null
}
```

The private response includes `firstName`, `lastName`, `email`, `phone`, `city`, `bio`, `gender`, `languageIds`, `profilePictureId` and `counselor` in `profile`. For patients and internal staff, `counselor` is null. For counselors it holds review status, title, price, license number, years of experience and specialties. Keep this response private.

### Approved counselors

Use the web account menu → **View profile** to try these edits. The web form sends only changed fields and creates the profile on first save if needed.

| Fields in a write request | Rule |
| --- | --- |
| `bio` | Editable by all three roles |
| `firstName`, `lastName`, `gender` | Locked after counselor approval, including on creation. A restricted field returns 403 for the whole write. |
| `professionalTitle`, `city`, `price`, `languageIds` | Editable here only by approved counselors. Use a positive MAD price with up to two decimals. Send the complete nonempty set of distinct language IDs from `GET /catalog/languages`. |
| License, experience, specialties, email, phone and review status | Read-only here. Unknown fields return 400. |

For example, an approved counselor can send the following to `PATCH /profiles/me`. The API checks approval and writes all changes in one database transaction. Other fields stay unchanged. A language ID that does not exist rejects the entire edit.

```json
{ "professionalTitle": "Counselor", "city": "Rabat", "price": 275.5 }
```

Staff corrections for locked fields require a separate workflow. Before approval, professional details still use the application workflow. Patient language preferences still use the preferences page.

Missing or invalid credentials return `401`. See the [profile HTTP tests](test/profiles.e2e-spec.ts) for examples.

## Patient view of a counselor

Use the `counselorId` returned by the directory or matching results in `GET /counselors/:id`. The endpoint requires a patient access token. An unknown or unapproved counselor returns `404`, even through a direct link.

The response wraps `counselorId`, `firstName`, `lastName`, `profilePictureId`, `title`, `city`, `bio`, `gender`, `expYears`, `price`, `specialties`, `languages` and `openSlotCount` in `counselor`. The title comes from `counselors.professional_title` and the city from `users.city`. A missing city or the signup choice `other` returns `null`. Languages and specialties are arrays of names. Fetch availability separately when opening the booking page.

A counselor can change their own professional title after approval. The badge indicates account approval. The current title is self-reported.

## Profile pictures

Pictures belong to the signed-in user. Patients and counselors can manage their own picture even before creating a profile. The directory, suggestions, counselor details and personal profile return the confirmed picture's document ID in `profilePictureId`, or `null` for initials. Use the documents API to change it.

1. Send `POST /documents` with `{"documentType":"PROFILE_PICTURE","fileType":"image/jpeg","fileSize":4096}`. Use the actual byte count of the prepared JPEG or PNG. Files must be nonempty and smaller than 50 MiB.
2. Send the exact bytes to the returned `uploadUrl` using `PUT` and the matching `Content-Type`. Only send the Nest bearer token to the API. Object storage needs the signed URL.
3. Send `POST /documents/:documentId/uploaded` with `{}`. The backend checks the stored content type and image header. The old photo stays visible until confirmation succeeds. Replacement changes the database records in one transaction, then attempts to delete the old object from storage.
4. Use `GET /documents?docType=PROFILE_PICTURE` for your own picture. `GET /documents/:documentId/download` issues a short-lived download URL to the owner, internal staff or a patient viewing an approved counselor's picture. Counselors can also view a patient's picture when they share a pending or live appointment. Treat signed URLs as temporary credentials.
5. Send `DELETE /documents/:documentId` as the owner to remove the picture. This leaves the profile and approval documents intact.

The browser must be able to reach the configured storage endpoint. Local S3 requires the `s3` service and the web origin in `CORS_ORIGINS`.

## Counselor Approval API

New counselors start in `DRAFT`. They appear in the review queue only after they submit a complete application. A reviewer can approve it, reject it, or request corrections. Each decision adds a new entry to the counselor’s feedback history.

### Endpoints

| Method and route | Access | Purpose |
| --- | --- | --- |
| `GET /counselors/review/me` | Counselor with `counselors:submit` | Read the saved profile, review status, feedback and missing requirements. |
| `PATCH /counselors/review/submit` | Counselor with `counselors:submit` | Save application details and move from `DRAFT` to `PENDING`. |
| `GET /counselors/review/pending` | Internal | List pending applications in signup order, oldest first. |
| `GET /counselors/review/:id` | Internal | Read the account and review summary. Users with `counselors:review` also see application details. |
| `PATCH /counselors/review/:id/review` | Internal with `counselors:review` | Decide a `PENDING` application, record feedback and email the counselor. |
| `PATCH /counselors/review/resubmit` | Counselor with `counselors:submit` | Save corrections and move from `RESUBMIT` back to `PENDING`. |

The default counselor role includes `counselors:submit`. On an existing database, run `npm run db:seed:system` from `backend/` to sync the permission catalog and system roles. This also grants the new permission to existing users assigned the counselor role.

### 1. Sign in and check the draft

Use `http://localhost:3000` as the local base URL. In Postman, send `POST /auth/sign-in` with **Body → raw → JSON**. The following account is available after running the [development seed](#3-seed-development-users).

```json
{
  "email": "counselor1@example.com",
  "password": "Password123!"
}
```

Copy the returned `accessToken` into **Auth → Bearer Token** for the counselor’s API requests. Send `GET /counselors/review/me` with **Body → none**. For a first submission, check that `review_status` is `DRAFT`. If this account has already submitted, use another draft counselor.

The response includes the saved `profile` and a checklist. This example shows part of a response for a counselor who still needs to enter a licence number and confirm an ID card upload.

```json
{
  "review_status": "DRAFT",
  "review_feedback": [],
  "profileComplete": false,
  "documentsComplete": false,
  "missingProfileFields": ["licenseNumber"],
  "missingDocuments": ["ID_CARD"],
  "canSubmit": false,
  "canResubmit": false
}
```

`GET /counselors/review/me` returns `403 Forbidden` when the counselor lacks `counselors:submit`. The `canSubmit` and `canResubmit` flags reflect the saved profile, confirmed uploads and current review status. A counselor can supply missing profile fields in the submission itself, so `canSubmit` may still be `false` while the form is complete on screen. Check the current form, confirmations, review status and `documentsComplete` before enabling submission. Refresh `GET /counselors/review/me` after confirming uploads.

### 2. Upload and confirm all three documents

Both submission routes require an `UPLOADED` file belonging to the signed-in counselor for each of these types.

- `PROFESSIONAL_LICENCE`
- `ID_CARD`
- `BACKGROUND_CHECK`

Repeat the following steps for each type in `missingDocuments`. Use sample files for local testing.

1. Send `POST /documents` with the counselor token and **Body → raw → JSON**. Replace `fileSize` with the exact size in bytes. Supported types are `application/pdf`, `image/jpeg` and `image/png`. Files must be nonempty and smaller than 50 MiB.

   ```json
   {
     "documentType": "ID_CARD",
     "fileType": "application/pdf",
     "fileSize": 123456
   }
   ```

2. Copy `uploadUrl` and `documentId` from the response. Send a `PUT` request to the full `uploadUrl` with **Auth → No Auth** and **Body → binary**. Select the file and set `Content-Type` to the same value as `fileType`.
3. Switch back to the backend URL and counselor token. Send `POST /documents/:fileId/uploaded` with **Body → none**, replacing `:fileId` with the returned `documentId`. Confirm that the response contains `"status": "UPLOADED"`.

A pending upload or a second copy of another document type cannot satisfy a missing requirement. Once all three uploads are confirmed, `GET /counselors/review/me` returns `"documentsComplete": true` and `"missingDocuments": []`.

### 3. Submit the application

Send **`PATCH http://localhost:3000/counselors/review/submit`** with the counselor token and **Body → raw → JSON**. The backend identifies the counselor from the token and checks their uploads directly. Leave user IDs, document IDs and file contents out of this request.

Signup saves the counselor’s first and last name on their account. Leave name fields out of both the submit and resubmit request bodies.

```json
{
  "professionalTitle": "Clinical Psychologist",
  "licenseNumber": "TEST-123",
  "city": "Casablanca",
  "specialtyIds": [1, 3],
  "otherSpecialties": "Mindfulness-based therapy",
  "languageIds": [1, 2],
  "price": 400,
  "expYears": 5,
  "credentialsConfirmed": true,
  "privacyPolicyAccepted": true
}
```

Use the counselor token to call `GET /catalog/specialties` and `GET /catalog/languages`. Both endpoints return items with an `id` and a `name` in the `specialties` or `languages` array. Display the names and send the selected IDs in `specialtyIds` and `languageIds`. The example IDs may differ from those in your database.

The backend combines submitted fields with the saved profile. Omitted profile fields keep their existing values. Each supplied list replaces the entire previous selection.

| Field | Requirement |
| --- | --- |
| `professionalTitle` | Required, up to 150 characters. |
| `licenseNumber` | Required, up to 100 characters. |
| `city` | Required primary practice city, up to 150 characters. |
| `specialtyIds`, `languageIds` | Each list needs at least one existing positive integer ID. Duplicates are rejected. |
| `price` | Required number in MAD per session, greater than zero and at most 99,999,999.99, with up to two decimal places. |
| `otherSpecialties` | Optional free text for additional focus areas. The catalog and directory filters use the specialties selected by ID. |
| `expYears` | Optional nonnegative integer. |
| `credentialsConfirmed`, `privacyPolicyAccepted` | Send both as boolean `true` on the first submission only. |

A successful submission returns **200 OK**.

```json
{
  "message": "Counselor submitted successfully",
  "status": "PENDING"
}
```

The backend saves the profile changes and status in one transaction. A failed submission leaves the saved application unchanged. This endpoint does not save partial drafts.

### 4. Review the application

Sign in as the seeded reviewer `internal1@example.com` using the same development password. Use the reviewer’s token for these requests.

1. Send `GET /counselors/review/pending`. Find the counselor by `users.email` and copy the top-level `id` for the `:id` routes. The nested `users.id` identifies the user account.
2. Send `GET /counselors/review/:id` to inspect the application details. The account name is available in `users.first_name` and `users.last_name`.
3. Send `PATCH /counselors/review/:id/review` with **Body → raw → JSON**. Choose `APPROVED`, `REJECTED` or `RESUBMIT` and include nonblank feedback. To test corrections, send this example.

```json
{
  "status": "RESUBMIT",
  "feedback": "Please correct the licence number to match the uploaded document."
}
```

The email includes the decision and the saved feedback. With local Mailpit running, check the message at <http://localhost:8025>. The review is saved before sending the email, and delivery failures are logged by the backend.

### 5. Correct and resubmit

Switch back to the counselor token. Send `GET /counselors/review/me` and check that `review_status` is `RESUBMIT`. The `review_feedback` array is ordered oldest first, with the latest feedback at the end.

Send **`PATCH /counselors/review/resubmit`** with just the corrected fields. Omit both confirmation fields. If only a document changed, confirm the new upload and send **Body → none**.

```json
{
  "licenseNumber": "TEST-124"
}
```

The backend rechecks the profile and all three uploads. A successful resubmission returns `200 OK` with `"status": "PENDING"` and preserves earlier feedback. The reviewer can now record another decision. Neither `APPROVED` nor `REJECTED` applications can be resubmitted.

### Troubleshooting

| Response | What to check |
| --- | --- |
| `400 Bad Request` | Check for missing uploads, missing fields, unknown IDs, extra JSON keys or invalid confirmations. See `GET /counselors/review/me` for the saved checklist. |
| `401 Unauthorized` | Sign in again and set the bearer token for the request. |
| `403 Forbidden` | Check the user type and the permission for the route. A rejected application also blocks submission. |
| `404 Not Found` | Verify the counselor ID or the signed-in account’s counselor record. |
| `409 Conflict` | Refresh the application status before retrying. For upload confirmation, check that the binary upload succeeded. |

### Implementation

- [Approval controller](src/approved/approved.controller.ts) defines the routes and access rules.
- [Submission DTO](src/approved/dto/submit-counselor.dto.ts) and [review DTO](src/approved/dto/review-counselor.dto.ts) define request validation.
- [Approval service](src/approved/approved.service.ts) checks completeness, saves changes and appends feedback. It uses the [approval document types](src/docuemnts/constants/documents.constants.ts) shared with the upload API.
- [Prisma schema](prisma/schema.prisma) defines the counselor fields and the existing `counselor_specialties` and `profile_languages` relationships. The [feedback history migration](prisma/migrations/20261212151742_preserve_counselor_review_feedback/migration.sql) preserves earlier feedback as the first array entry.
