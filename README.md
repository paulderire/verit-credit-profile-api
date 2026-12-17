# Verit — Explainable Credit Profile API

**API Development (ITLAD701) practical project · Rwanda Polytechnic — Kigali College**

Verit addresses a practical gap for community lenders: limited, scattered financial history can make it difficult to understand a borrower's cash-flow pattern. The API stores borrower profiles and categorized income, bills, and expenses, then returns explainable six-month descriptive factors. It deliberately does not calculate a credit score or make a lending decision.

## Problem, users, and objectives

- **Problem:** informal and small community lenders often lack a consistent, consent-based way to review a borrower's recorded cash-flow history.
- **Borrowers:** maintain a profile and financial activity, and grant or withdraw sharing consent.
- **Lenders:** review a profile only after the borrower has consented.
- **Demo operator/admin:** configures the database and JWT secret; admin account self-registration is disabled.
- **Objectives:** persist structured data; validate requests; provide CRUD for transactions; protect API access; document routes; and explain results in plain language.

## Technology and structure

- Node.js 18+, Express 4, PostgreSQL 13+, `pg`, OpenAPI 3.0.3 / Swagger UI.
- `src/app.js` routes and validation; `src/profile.js` profile calculations; `src/server.js` configuration and startup.
- `migrations/` versioned SQL; `scripts/migrate.js` applies pending migrations once; `test/` automated API and calculation tests; `public/` demo workspace.
- PostgreSQL constraints enforce valid transaction types, positive amounts, borrower relationships, and bill-only payment flags. Queries use positional parameters to prevent SQL injection.

## Data model

```mermaid
erDiagram
  BORROWERS ||--o{ TRANSACTIONS : records
  APP_USERS {
    uuid id PK
    text full_name
    text email UK
    text password_hash
    text password_salt
    text role
    timestamptz created_at
  }
  BORROWERS {
    int id PK "sequential"
    text full_name
    text email
    boolean sharing_consent
    timestamptz consent_updated_at
    timestamptz created_at
  }
  TRANSACTIONS {
    uuid id PK
    int borrower_id FK
    text type
    numeric amount
    text category
    date occurred_on
    boolean bill_paid_on_time
    timestamptz created_at
  }
```

`app_users` stores classroom account credentials and roles. `borrowers` is the profile entity, and `transactions` references a borrower. Borrower IDs are sequential integers; existing UUIDs are preserved in `legacy_uuid` during the upgrade. Transaction and app-user IDs remain UUIDs. Account-to-borrower ownership linking and user-token enforcement are intentionally not implemented in this teaching edition.

## Setup

Requirements: Node.js 18 or newer and PostgreSQL 13 or newer.

```powershell
npm install
Copy-Item .env.example .env
```

Set `DATABASE_URL` to a database and a private random `JWT_SECRET` (at least 32 characters) in `.env`. Create the database, then apply SQL migrations and start the app:

```powershell
npm run db:migrate
npm start
```

Open <http://localhost:3000> for the demo workspace, <http://localhost:3000/api-docs> for Swagger, or <http://localhost:3000/openapi.json> for the specification. `GET /health` checks PostgreSQL connectivity.

## API summary

Registration and login are public endpoints. Login issues an HS256 bearer token valid for one hour. Use `Authorization: Bearer <token>` on protected routes. `JWT_SECRET` must be a private random value of at least 32 characters. `API_KEY` is accepted only as a temporary signing-secret fallback for existing Railway deployments; set `JWT_SECRET` there to use a separate secret.

| Method | Path | Purpose | Success |
| --- | --- | --- | --- |
| GET | `/health` | API/database health | 200 |
| POST | `/api/auth/register` | Register borrower/lender account; salted scrypt hash | 201 |
| POST | `/api/auth/login` | Verify credentials and issue a one-hour bearer token | 200 |
| POST | `/api/borrowers` | Create borrower | 201 |
| GET | `/api/borrowers/{borrowerId}` | Read borrower | 200 |
| PATCH | `/api/borrowers/{borrowerId}/consent` | Grant/withdraw lender sharing | 200 |
| POST | `/api/borrowers/{borrowerId}/transactions` | Create income, bill, or expense | 201 |
| GET | `/api/borrowers/{borrowerId}/transactions` | List activity | 200 |
| PATCH | `/api/borrowers/{borrowerId}/transactions/{transactionId}` | Update transaction fields | 200 |
| DELETE | `/api/borrowers/{borrowerId}/transactions/{transactionId}` | Delete transaction | 204 |
| GET | `/api/borrowers/{borrowerId}/profile` | Get six-month descriptive profile | 200 |
| GET | `/api/lender/borrowers/{borrowerId}/profile` | Lender profile; requires consent | 200 / 403 |

Validation errors return 400, missing resources 404, missing/invalid/expired bearer token 401, and database/server errors 500 with a generic message. Duplicate account email returns 409.

### Sample requests

```http
POST /api/borrowers
Authorization: Bearer <token>
Content-Type: application/json

{"fullName":"Amina Example","email":"amina@example.test"}
```

```http
POST /api/borrowers/{borrowerId}/transactions
Authorization: Bearer <token>
Content-Type: application/json

{"type":"bill","amount":35000,"category":"utilities","occurredOn":"2026-12-03","billPaidOnTime":true}
```

Bills require `billPaidOnTime`; other transaction types must omit it. Amounts must be positive, dates real `YYYY-MM-DD` dates, borrower IDs are positive integers starting at 1, and transaction IDs remain UUIDs. See Swagger for full request/response schemas and examples.

## Security and limitations

- Environment variables hold secrets and database connection details; `.env` is ignored by Git.
- Signed bearer tokens protect `/api` routes; SQL is parameterized; input is validated; errors do not reveal database details.
- Account passwords use Node's built-in scrypt with a unique random salt and timing-safe comparison. Admin self-registration is blocked.
- Lender profile access checks borrower consent before retrieving activity.
- **Demonstration limitation:** access tokens are signed and expire after one hour, but roles are not yet used for per-user route authorization and accounts are not linked to borrower records. A production deployment also needs refresh/revocation, rate limiting, audit and retention policy, and a privacy/security review.
- Use synthetic records only. Profile thresholds are illustrative and are not validated lending criteria.

## Verification

Run `npm test`. The tests cover auth and salted password storage, admin self-registration rejection, token signature and expiry validation, consent gating, transaction CRUD routing, input validation, OpenAPI availability, and descriptive profile calculations. Database migration and live PostgreSQL checks require working credentials in `.env`.

## Deployment

Production API: `https://verit-credit-profile-api-production.up.railway.app`  
Swagger UI: `https://verit-credit-profile-api-production.up.railway.app/api-docs/`

Railway applies pending migrations before starting the service. `npm start` also checks for pending migrations, so the API will not start before its schema is ready. Migration `003_sequential_borrower_ids.sql` converts existing borrower and transaction references without deleting records, keeps each old borrower UUID in `legacy_uuid`, and assigns new borrower IDs from the next sequence value. Set `DATABASE_URL` and a private random `JWT_SECRET` as Railway variables; never commit them.
