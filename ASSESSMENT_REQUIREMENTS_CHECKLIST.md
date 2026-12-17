# ITLAD701 practical assessment · Verit

**Rwanda Polytechnic – Kigali College · 50 marks**

| Task | Marks | Implementation evidence |
|---|---:|---|
| 1. Problem and requirements | 4 | [README](README.md#problem-and-users) describes the collateral and financial-history gap, objectives, intended users, and functional requirements. |
| 2. Database design | 7 | [ERD](README.md#architecture-and-erd) and four related PostgreSQL tables. [Migrations](migrations/) define keys and integrity constraints. Startup connects through `DATABASE_URL` and applies pending migrations. The integration test exercised the schema in PostgreSQL 16. |
| 3. API development | 12 | [Express routes](src/app.js) implement profile and transaction CRUD, statement imports, consent, and profile reads with input validation, HTTP status codes and JSON errors. |
| 4. API security | 7 | [Authentication and authorization](src/app.js) use signed tokens, scrypt, role and ownership enforcement, lender- and source-specific consent, parameterized SQL, and environment secrets. |
| 5. Documentation | 5 | [OpenAPI](openapi.json), Swagger UI at `/api-docs/`, and [README examples](README.md#api-reference). |
| 7. Deployment | 5 | [Railway deployment settings](railway.json), [API base URL](https://verit-credit-profile-api-production.up.railway.app/), and public [database health check](https://verit-credit-profile-api-production.up.railway.app/health). Confirm the running revision in Swagger before presenting. |
| 8. Presentation and demo | 10 | [PowerPoint](Verit_API_Assessment_Presentation.pptx) and [presentation guide](PRESENTATION_GUIDE.md) cover the problem, architecture, data model, controls, and a synthetic live demonstration. |

Run `npm test` for the standard tests. The [PostgreSQL integration test](test/postgres.test.js) runs when `VERIT_TEST_DATABASE_URL` points to a dedicated migrated database. The assessment brief moves directly from Task 5 to Task 7.
