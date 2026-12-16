# ITLAD701 Practical Assessment — Requirements & Implementation Checklist

**Project:** Verit — Explainable Credit Profile API  
**Institution:** Rwanda Polytechnic — Kigali College  
**Assessment maximum:** 50 marks  
**Status key:** `[x] Implemented` · `[~] Partially implemented` · `[ ] Pending`

This checklist distinguishes requirements stated in the assessment PDF from implementation evidence in this project. A requirement is marked complete only where the code or a deliverable supports it. A passing mocked/API test is not treated as proof of a live database or deployment.

## Task 1 — Problem identification and requirements analysis (4 marks)

- [x] **Identify and clearly describe a real-world problem.** Community lenders may have scattered or incomplete cash-flow records. Verit organizes recorded income, bills, and expenses into a six-month descriptive profile. See `README.md` — “Problem, users, and objectives”.
- [x] **Define the objectives of the proposed solution.** Persist structured records, validate requests, provide transaction CRUD, protect access, document endpoints, and explain profile factors. See `README.md`.
- [x] **Identify functional requirements and intended users.** Borrowers, lenders, and demo operator are identified; API actions are listed in `README.md`.

**Assessment status:** requirements are documented. Confirm the problem choice with your lecturer/community context if they expect evidence of local consultation.

## Task 2 — Database design and implementation (7 marks)

- [x] **Design an Entity Relationship Diagram (ERD).** Mermaid ERD is included in `README.md` and the relationships are shown in the presentation deck.
- [x] **Select a relational database management system.** PostgreSQL is configured and described in the project.
- [x] **Implement at least three logically related database tables.** Migrations define `borrowers`, `transactions`, and `app_users` (`migrations/001_initial.sql`, `migrations/002_app_users.sql`).
- [x] **Apply primary keys, foreign keys, and integrity constraints.** UUID primary keys; `transactions.borrower_id` foreign key; checks for type, amount, non-empty values, and bill-payment flag; unique app-user email.
- [x] **Establish a backend-to-database connection.** `src/server.js` constructs a PostgreSQL pool from `DATABASE_URL`; route queries use the pool.
- [~] **Run the schema against the configured database.** The migration runner now applies ordered, pending SQL migrations (`scripts/migrate.js`), but the configured PostgreSQL login was rejected during this work. Successful live migration is not verified.

**Assessment status:** design and migration implementation are present; live database setup and verification remain pending.

## Task 3 — API design and development (12 marks)

- [x] **Select a suitable language and backend framework.** Node.js and Express are used (`package.json`, `src/app.js`).
- [x] **Develop RESTful API endpoints addressing the problem.** Borrower, transaction, profile, consent, health, and account routes are implemented in `src/app.js`.
- [~] **Implement Create, Read, Update, and Delete (CRUD) operations.** Transactions support POST/GET/PATCH/DELETE. Borrower records currently support create/read and consent update; borrower delete and general borrower update are not provided.
- [x] **Apply appropriate HTTP methods and status codes.** Includes 201 create, 200 read/update, 204 delete, 400 validation, 401 missing API key, 403 consent restriction, 404 missing record, and 409 duplicate account email.
- [x] **Implement input validation, error handling, and response structures.** Validation is in `src/app.js`; shared error handler returns JSON and hides internal server error details.
- [x] **Organize source code using an appropriate project structure.** Routes, profile calculations, startup, migrations, tests, and static workspace are separated into `src/`, `migrations/`, `scripts/`, `test/`, and `public/`.

**Assessment status:** API requirements are substantially implemented; CRUD is complete for transactions, not for borrower records.

## Task 4 — API security implementation (7 marks)

- [~] **Implement user authentication.** Account registration and login verify passwords using per-user random-salt scrypt hashes (`src/app.js`). Login does not issue a session or token; protected calls still use a shared API key.
- [~] **Implement authorization and access control.** All `/api` routes require the API key, and lender profile access is denied unless borrower consent is active. Account roles are stored but are not enforced per request; there is no borrower/account ownership link.
- [x] **Apply secure password hashing where applicable.** Passwords use Node.js `scryptSync`, a random salt, and timing-safe comparison; plaintext passwords are not stored.
- [x] **Protect against unauthorized access and SQL injection.** API-key middleware guards `/api`; SQL values use PostgreSQL positional parameters. Input validation and database constraints provide additional safeguards. This is a classroom API-key model, not production-grade identity access control.
- [x] **Secure sensitive configuration using environment variables.** `DATABASE_URL`, `API_KEY`, and `PORT` are loaded from environment; `.env` is gitignored and `.env.example` provides placeholders.

**Assessment status:** security controls are implemented for a teaching demonstration; authentication tokens and role/ownership-based authorization remain incomplete. Do not describe this as production authentication.

## Task 5 — API documentation (5 marks)

- [x] **Document developed API endpoints.** `openapi.json` lists the API paths and operations; Swagger UI is served at `/api-docs`.
- [x] **Specify HTTP methods, URLs, parameters, and authentication requirements.** OpenAPI path parameters, methods, and API-key security are defined.
- [~] **Provide sample requests, responses, and relevant status codes.** README and OpenAPI contain request examples and response schemas/statuses. Some account-route error responses and response examples could be more complete.
- [x] **Use Swagger/OpenAPI or another suitable tool.** OpenAPI 3.0.3 and Swagger UI are implemented.

**Assessment status:** documentation is available locally; dynamic Swagger access depends on starting the API with valid database settings.

## Task 6 — Not listed in the supplied assessment

The PDF moves from Task 5 to Task 7. No Task 6 requirement or marks allocation appears in the supplied document.

## Task 7 — API deployment (5 marks)

- [ ] **Deploy the backend and configure its database.** No remote host/database deployment has been performed.
- [x] **Configure the production environment appropriately.** Deployment instructions specify host environment secrets, migration release step, and start command in `README.md`; actual production environment is not configured.
- [ ] **Provide an accessible API base URL.** No deployed base URL exists yet.
- [ ] **Demonstrate deployed APIs are operational.** Local automated tests pass, but no deployed service has been demonstrated.

**Assessment status:** deployment remains pending. Local PostgreSQL is running, but the configured login was rejected, preventing verified migration/live database operation. Hosting account and working database access are also required.

## Task 8 — Project presentation and demonstration (10 marks)

- [x] **Present the identified problem and proposed solution.** Covered in `Verit_API_Assessment_Presentation.pptx` and `PRESENTATION_GUIDE.md`.
- [~] **Demonstrate functionalities of the deployed APIs.** A live demo sequence is prepared in `PRESENTATION_GUIDE.md`; live execution requires working database credentials and (for the rubric wording) a deployment.
- [x] **Explain technologies, design decisions, and security mechanisms.** Slides and speaker notes cover architecture, PostgreSQL ERD, CRUD/status codes, validation, scrypt, SQL parameterization, and consent.
- [x] **Prepare for technical questions.** `PRESENTATION_GUIDE.md` includes likely questions and suggested answers, including current authentication and deployment limitations.

**Assessment status:** presentation and speaker notes are ready. Rehearse the live demo after database connectivity is fixed; be transparent if it must be presented as a local rather than deployed demonstration.

## Verification performed for this checklist

- `npm test`: **9 passed, 0 failed**.
- JavaScript syntax checks passed for API, UI, migrations runner, and deck generator.
- `openapi.json` parses as valid JSON.
- PowerPoint opened successfully; the deck contains **10 slides and speaker notes on all 10**.
- `npm audit`: **0 vulnerabilities** at the time of this check.
- PostgreSQL service was found running, but configured credentials were rejected; migrations and live API/database workflow were not verified.
- No external deployment has been made.

## Remaining work to close the marked gaps

1. Configure a valid `DATABASE_URL` in the local `.env`, then run `npm run db:migrate` and verify `/health` plus a synthetic CRUD flow.
2. Choose a hosting platform and deploy the API with a managed PostgreSQL database; configure secrets, apply migrations, and record the public base URL.
3. For stronger Task 4 coverage, issue expiring login sessions/tokens, enforce roles on protected routes, and link borrower accounts to borrower records.
4. Optionally complete borrower update/delete operations and expand account-route Swagger response examples.
