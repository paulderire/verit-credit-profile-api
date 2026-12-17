# Verit · Explainable Credit Profile API

**Rwanda Polytechnic – Kigali College · ITLAD701 API Development practical project**

## Problem and users

People and small businesses in Rwanda and across East Africa can have steady cash flow and still struggle to qualify for loans when they lack collateral, formal employment records, or a long credit history. Their income and payments may be spread across bank accounts, mobile money, and regular-payment records.

Verit brings those records into a six-month profile a lender can use when considering a loan without collateral. An individual or business borrower can manage financial records, see how each factor is calculated, and choose which sources a named lender can use. Lenders receive the resulting summary and its data coverage. They apply their own lending policy and make the decision. The demo operator configures PostgreSQL, the signing secret, and the deployment.

Functional requirements are account registration and login, profile and transaction CRUD, statement import, explainable profile calculations, lender-specific consent and withdrawal, documented APIs, and a health check that confirms database connectivity.

## Architecture and ERD

The browser workspace calls an Express REST API. The API validates input, queries PostgreSQL through parameterized SQL, and calculates factors in `src/profile.js`. The numbered migrations are applied once in order. Swagger UI uses the same OpenAPI specification served by the application.

```mermaid
erDiagram
    APP_USERS o|--o{ BORROWERS : owns
    APP_USERS ||--o{ PROFILE_SHARES : receives
    BORROWERS ||--o{ PROFILE_SHARES : grants
    BORROWERS ||--o{ TRANSACTIONS : records
    APP_USERS {
        uuid id PK
        text email UK
        text role
        text password_hash
        text password_salt
    }
    BORROWERS {
        int id PK
        uuid owner_id FK
        text full_name
        text profile_type
    }
    TRANSACTIONS {
        uuid id PK
        int borrower_id FK
        text source
        text source_reference
        text type
        numeric amount
        date occurred_on
        boolean bill_paid_on_time
    }
    PROFILE_SHARES {
        int borrower_id PK, FK
        uuid lender_id PK, FK
        text_array sources
        timestamptz updated_at
    }
```

PostgreSQL checks valid roles, positive amounts, permitted sources, required bill-payment flags, and referential integrity. A unique key on profile, source, and reference makes statement retries safe. Deleting a profile also removes its transactions and shares. Legacy profile IDs and records are preserved. Profiles created before account ownership was enforced require an operator to verify and assign the owner. Previous global sharing flags grant no access through the current API.

## Setup and deployment

Requires Node.js 18+ and PostgreSQL 13+. Install dependencies with `npm ci`, copy `.env.example` to `.env`, set `DATABASE_URL` and a random `JWT_SECRET` of at least 32 characters, then run `npm start`. A blank PostgreSQL database is sufficient. Startup applies the schema migrations. Never commit `.env`.

The existing Railway service uses `railway.json` to migrate before deployment and waits for `GET /health` to confirm its PostgreSQL connection. Configure the database URL and signing secret as Railway service variables.

- Workspace and API base URL [Verit on Railway](https://verit-credit-profile-api-production.up.railway.app/)
- Interactive documentation [Swagger UI](https://verit-credit-profile-api-production.up.railway.app/api-docs/)
- Live database check [Health](https://verit-credit-profile-api-production.up.railway.app/health)

## API reference

Open the workspace at `http://localhost:3000`, Swagger at `/api-docs/`, or the specification at `/openapi.json`. Register a borrower or assessment lender and log in to receive a one-hour bearer token. Send it in `Authorization: Bearer <token>` on protected endpoints. In the table, `:id` is the sequential profile ID.

| Method | Path | Access and response |
| --- | --- | --- |
| GET | `/health` | Public · PostgreSQL connectivity · 200 |
| POST | `/api/auth/register` | Public · create account · 201 |
| POST | `/api/auth/login` | Public · get signed access token · 200 |
| GET / POST | `/api/borrowers` | Borrower · list owned profiles / create profile · 200 / 201 |
| GET / PUT / DELETE | `/api/borrowers/:id` | Owner · read / replace details / delete profile · 200 / 200 / 204 |
| GET / POST | `/api/borrowers/:id/transactions` | Owner · list / create transactions · 200 / 201 |
| PATCH / DELETE | `/api/borrowers/:id/transactions/:transactionId` | Owner · correct / delete transaction · 200 / 204 |
| POST | `/api/borrowers/:id/imports` | Owner · import statement · 201, or 200 when every reference already exists |
| GET | `/api/borrowers/:id/profile` | Owner · full summary or preview using repeated `source` query parameters · 200 |
| GET | `/api/borrowers/:id/shares` | Owner · list active lender grants · 200 |
| PATCH | `/api/borrowers/:id/consent` | Owner · grant, replace, or withdraw a named lender’s access · 200 |
| GET | `/api/lender/borrowers` | Lender · list profiles with active grants · 200 |
| GET | `/api/lender/borrowers/:id/profile` | Lender · read summary for approved sources · 200 or 403 |

Invalid input returns 400, missing or invalid authentication returns 401, the wrong role or missing lender consent returns 403, unavailable owner resources return 404, duplicate account email returns 409, and oversized bodies return 413.

### Importing financial records

Choose `bank`, `mobile_money`, or `regular_payments`. The browser accepts a normalized CSV file. API clients can submit the same CSV in `{"source":"bank","csv":"..."}` or submit a JSON `transactions` array. Each batch allows up to 500 records. Use stable references prefixed by an account or wallet identifier when needed to distinguish records from different statements of the same source. Keep transfer rows between your own accounts and duplicate copies of the same activity out of the input. The platform uses Rwandan francs (RWF).

```csv
reference,type,amount,category,occurredOn,billPaidOnTime
acct1:001,income,450000,Sales,2026-12-01,
acct1:002,bill,35000,Utilities,2026-12-03,true
```

For bill records, set `billPaidOnTime` only when you know whether the payment was on time. If punctuality is unknown, record the outflow as an expense so it contributes to cash flow without changing the bill-payment factor. For current dates, download the sample from the borrower screen. Invalid rows reject the batch before any records are written. A successful import returns counts such as `{"imported":2,"skipped":0}`.

### Sharing and interpreting a profile

Use **Preview lender view** after selecting sources to review the scoped profile before granting consent. In the API, request `/api/borrowers/:id/profile?source=bank&source=mobile_money` to preview those sources.

Send `{"lenderEmail":"lender@example.test","sharingConsent":true,"sources":["bank"]}` to the profile’s consent route. The grant appears under **Profiles shared with you** for the named lender, who can request a summary calculated from bank records only. Changing the source list replaces the previous grant. Sending the email and `"sharingConsent":false` withdraws access. Grants apply to the current profile, including later records from approved sources. The lender response includes the profile name, type, summary, and source coverage. Contact details and raw activity remain in the borrower's workspace.

The profile covers the current UTC month through today and the five preceding months. It shows months with income, the proportion of recorded bills paid on time, net income after recorded outgoings, and how often the monthly balance was positive or negative. Months without data are shown explicitly and excluded from the stability comparison. Displayed totals depend on the completeness and accuracy of the submitted records.

## Security and assessment scope

Passwords are salted and hashed with scrypt. The API enforces signed bearer tokens, role checks, borrower ownership, and a source-scoped consent check in the same database read as lender data retrieval. It avoids caching API responses, keeps secrets in environment variables, validates input before writing, and uses parameterized SQL.

Use synthetic data for the assessment. Files are borrower-supplied and may be corrected by the borrower. The build supports standardized statement imports in RWF. Direct provider integrations, independent transaction verification, institutional lender onboarding, audit and retention controls, underwriting validation, and jurisdiction-specific regulatory review remain prerequisites for actual lending use with customer data. No default reduction or regulatory compliance has been established.

## Verification and presentation

Run `npm test` for the local suite. Set `VERIT_TEST_DATABASE_URL` to a dedicated migrated test database and rerun for the PostgreSQL integration test. It checks ownership, role enforcement, CSV validation, duplicate and concurrent import retries, transaction CRUD, lender source filtering, and consent withdrawal. See [the presentation and demo guide](PRESENTATION_GUIDE.md) and [the assessment checklist](ASSESSMENT_REQUIREMENTS_CHECKLIST.md).
