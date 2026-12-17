# Verit · ITLAD701 presentation and demonstration

**Rwanda Polytechnic – Kigali College · Practical API Development Assessment**

## Opening

“People and small businesses may have steady income but lack collateral or a formal credit history. Their financial activity can be spread across several services. Verit lets them combine that history into a profile that lenders can use when considering a loan without collateral. Borrowers can inspect each factor and decide who sees the profile.”

## Live walkthrough

1. Open the [Railway workspace](https://verit-credit-profile-api-production.up.railway.app/), [health response](https://verit-credit-profile-api-production.up.railway.app/health), and [Swagger UI](https://verit-credit-profile-api-production.up.railway.app/api-docs/). Confirm OpenAPI shows version **2.1.0** and health returns `{"status":"ok"}`.
2. Register one fictional borrower and one fictional lender. Use different browser tabs and sign the appropriate user into each one. Register a second lender if you want to demonstrate separation between lender accounts.
3. As the borrower, create a business profile called **Kigali Sample Shop**. Note its numeric ID. Download the sample CSV, select **Bank account**, and import it. Import the same file again to show that existing references are skipped.
4. Record a manual transaction, edit it, then delete it. In Swagger, you can demonstrate the same operations with POST, PATCH, and DELETE and show their 201, 200, and 204 responses.
5. Show the income, bill-payment and monthly cash-flow factors. Explain that the current month is partial and that months without records are listed separately. Add a manual entry you will leave outside the lender’s grant.
6. As the lender, try opening the profile before a grant. Call the route from Swagger with the lender token to show 403. As the borrower, select **Bank account** only. Open **Preview lender view**, compare it with your full profile, then save consent for the lender’s email.
7. Refresh **Profiles shared with you** as the named lender and open the new listing. Compare coverage with the borrower’s view. Show that the bank records contribute to the lender’s factors and the manual entry stays outside their scope. If using a second lender, show that the second account still receives 403.
8. Withdraw consent from the borrower’s share list. Refresh the lender’s list to show that the profile disappeared. Use **Look up by profile ID** to show the direct route still returns 403. Delete the synthetic borrower profile after the demonstration using Swagger.

For Swagger, log in through its public endpoint and paste the returned token into **Authorize**. Switch tokens when changing roles.

## Design points

- Express defines the REST routes and common error responses. PostgreSQL foreign keys tie account ownership, activity and sharing together.
- Amounts, transaction categories, valid dates, source values, and bill flags are validated. A unique database constraint prevents concurrent re-imports from duplicating a source reference.
- The server signs one-hour bearer tokens and verifies them on protected requests. Passwords are stored as salted scrypt hashes. An authenticated borrower can only access owned profiles. A lender grant names both the account and permitted sources.
- SQL placeholders keep values separate from SQL statements. Lender access and source filtering happen in the same SQL query. API responses are marked no-store.

## Likely technical questions

| Question | Answer |
|---|---|
| What does Verit contribute to a lending decision? | It shows the recorded evidence behind income continuity, on-time bill payments, and the direction and stability of cash flow. The lender weighs the profile alongside its own lending criteria. |
| Why use PostgreSQL? | Foreign keys preserve ownership and transaction links. Constraints and unique indexes maintain integrity even when requests run concurrently. |
| How does consent work? | A grant matches a specific profile and lender account and lists included sources. Withdrawal stops future API reads. |
| How do you know statements are complete? | The demo shows coverage by month and source and accepts borrower-supplied records. Provider verification and approved lender onboarding are required before use with customer data. |
| How did you test it? | The unit and API suite covers validation and calculations. The PostgreSQL integration test exercises a borrower, two lenders, duplicate imports, scope filtering and withdrawal using synthetic data. |
