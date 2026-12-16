# Verit API — Friday Presentation Guide

**Practical assessment: API Development (ITLAD701)**  
**Target presentation: 7–9 minutes, followed by questions**

## Opening (30 seconds)

“Good morning. My project is Verit, a REST API for organizing a borrower's recorded income, bills, and expenses into an explainable six-month financial profile. It addresses the difficulty community lenders can face when financial history is scattered or incomplete. Verit describes recorded activity; it does not calculate a credit score or approve loans.”

## Slide plan and speaker notes

### 1. Problem and users (45 seconds)

- Community lenders may not have a consistent view of informal cash-flow histories.
- Borrowers need to control whether their profile can be shared.
- Users: borrowers, lenders, and a demo operator.
- Intended result: structured records and an understandable summary.

**Say:** “I chose this problem because financial information can be fragmented. The system creates one structured record and makes lender access depend on borrower consent.”

### 2. Requirements and solution (45 seconds)

- Create and read borrower records.
- Record income, bills, and expenses; list, edit, and delete transactions.
- Calculate six-month income coverage, bill-payment rate, and net cash flow.
- Let the borrower grant or withdraw sharing consent.
- Provide documented REST endpoints and a browser demo workspace.

### 3. Architecture and technologies (60 seconds)

- Browser workspace → Express REST API → PostgreSQL.
- Node.js/Express handles HTTP routes, validation, and consistent errors.
- PostgreSQL stores normalized borrower, transaction, and app-user records.
- `pg` sends parameterized SQL; OpenAPI/Swagger documents the API.
- Explain that the profile function is descriptive arithmetic, not a machine-learning or credit-scoring model.

### 4. Database model (60 seconds)

- `borrowers` has a UUID primary key and consent fields.
- `transactions` has a UUID key and borrower foreign key; database constraints limit transaction types and require positive amounts.
- `app_users` stores role and salted password hash/salt.
- Relationship: one borrower has many transactions.
- Migrations make schema setup repeatable.

**Say:** “The foreign key ensures a transaction belongs to an existing borrower. Constraints protect data even if a request bypasses the browser.”

### 5. API and security (75 seconds)

- Show Swagger at `/api-docs` and mention `openapi.json`.
- Point out CRUD transaction routes and status codes: create 201, read/update 200, delete 204, invalid input 400, missing record 404.
- `/api` endpoints use an API key from environment configuration.
- Login verifies passwords using per-account random salts and scrypt hashes; comparison is timing-safe.
- SQL parameters prevent injection; error messages do not expose database internals.
- Lender profile route checks consent and responds 403 if consent is absent.
- Be candid: classroom login currently verifies credentials but does not issue a token/session; role values are stored, while protected routes share one demo API key.

### 6. Live demonstration (2–3 minutes)

Use fictitious/sample values only. Have the server and database running before the presentation.

1. Open the browser workspace at `http://localhost:3000` and enter the configured API key.
2. Optionally register a sample borrower account with a password of at least 10 characters, then verify login. Explain that this is the classroom credential demonstration.
3. Create a borrower such as “Amina Example” (`amina@example.test`). Copy the displayed borrower UUID.
4. Add an income record (for example RWF 450,000) with a date inside the current six-month period.
5. Add a bill (for example RWF 35,000) and select whether it was paid on time.
6. Show the updated profile factors and the recorded transaction list.
7. Edit a transaction by selecting “Edit in form”, changing the amount/category, then saving.
8. Delete a sample transaction and show the refreshed list/profile.
9. Grant consent; show the consent status. In Swagger, call the lender profile endpoint. Withdraw consent and show the 403 response.
10. Show a validation error (e.g. invalid date) or missing API key if time allows.

If a live database is unavailable, use the Swagger documentation and explain the sequence without claiming live execution.

### 7. Testing, limits, and next steps (45 seconds)

- Automated checks: `npm test` (report actual result on presentation day).
- Database live check is separate from the mocked HTTP tests.
- Limits: demo shared API key, no token/session enforcement or account/borrower ownership link, no deployment URL yet, illustrative profile factors.
- Next steps for a real service: identity-bound sessions/tokens and role checks, TLS and rate limiting, audit/privacy controls, deployment, and independent review.

**Closing:** “Verit demonstrates a documented, database-backed REST API with validation, transaction CRUD, password hashing, and consent-aware profile access. Its output is an explanation of recorded activity, not a lending decision.”

## Likely questions and suggested answers

**Why did you choose PostgreSQL?**  
The data is relational: each borrower can have many transactions, and foreign keys and constraints preserve those relationships.

**How do you reduce SQL injection risk?**  
Values are passed as query parameters rather than concatenated into SQL strings.

**How is a password stored?**  
The server generates a random salt per account and stores a scrypt-derived hash and that salt, never the plaintext password.

**How does consent work?**  
Consent is stored on the borrower. The lender profile endpoint checks it before returning any profile data; otherwise it returns 403.

**Is this a credit score?**  
No. It reports the count of months with income, the on-time share of recorded bills, and recorded income minus bills and expenses over six months. It has no trained model or approval threshold.

**What is the current authentication limitation?**  
Registration and login demonstrate salted password storage and verification, but this assessment build does not issue a session/token or bind borrower records to users. API calls use a shared configured key, so it is a teaching prototype rather than production-grade identity and authorization.

**What remains before deployment?**  
Working database credentials, a production host and managed database, environment secrets, migrations, and verification of the deployed health and sample CRUD endpoints.

## Before Friday checklist

- [ ] Set valid local `DATABASE_URL` and private `API_KEY` in `.env`.
- [ ] Run `npm run db:migrate` and confirm both migrations apply.
- [ ] Run `npm test` and save the result.
- [ ] Run `npm start`; verify `/health`, `/api-docs`, and the browser workspace.
- [ ] Rehearse the demo with sample data, and use only fictional personal details.
- [ ] If deploying, configure host/database/secrets, deploy, run migrations, and record the public base URL.
- [ ] Keep the `x-api-key` secret off slides and out of screenshots.
