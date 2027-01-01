# FinSight · Finance and analytics dashboard

FinSight is a personal/small-business finance tracker with a React/Vite frontend and Supabase (PostgreSQL and Auth). It records manually entered finances, not live bank accounts or payments.

## Run locally

Use a current Node.js LTS release compatible with Vite.

1. Create an empty Supabase project. In its SQL Editor run the migration in `supabase/migrations/` **once**, or use the Supabase CLI migration workflow from the repo root. Do not run both; SQL Editor execution does not automatically record CLI migration history.
2. In Supabase Auth, enable email/password sign-in. Set **Site URL** to the actual deployment origin and add the permitted local and preview redirect URLs (including `http://localhost:5173/`). Confirm email template/SMTP delivery before relying on signup or recovery.
3. Copy `application/.env.example` to `application/.env.local`, and set the project URL and **publishable** key (starts with `sb_publishable_`). Never use a service-role or secret key in the frontend.
4. Run:
   ```sh
   cd application
   npm ci
   npm run dev
   ```
   Sign up and verify email if your project requires it. An empty workspace may create its own records or explicitly load fictional sample data.

## What works

- Email/password sign-in, signup, sign-out, recovery; profiles and time zone preferences.
- Accounts, categories, transactions and customers backed by Postgres, with create/edit/delete where applicable (categories support creation and selection).
- Overview and analytics based on completed transactions, date filters and comparisons to the previous period.
- Wallet balances computed in the database from opening balance, completed amounts and pending outgoing reservations.
- Search, CSV import with preview and atomic insert, validated format, duplicate detection, and CSV export with formula-injection protection.
- Optional sample data only in an empty workspace. Sample records are fictional and never loaded automatically.

The currency is INR. All amounts are stored as integer paise, not floating point. Opening balances are recorded before the logged transactions; completed income adds to the ledger, completed expense subtracts, pending outgoing entries reserve funds, and cancelled entries affect neither balance nor reports. No currency conversion, money transfers, tax filing, bank sync, push/email notifications or MFA are presented as implemented.

## Security and schema

The six exposed tables are protected with RLS and explicit authenticated-role grants. Users may access only rows owned by their authenticated UUID. Composite foreign keys prevent cross-owner account, category and customer references. The balance view uses security-invoker behavior. Demo seeding runs under the signed-in user's permissions. Do not put real customer or financial records in a public demo account. The app is a demo tracker, not a regulated financial product.

## Tests

```sh
cd application
npm ci
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
cd ../supabase/tests
npm ci
npm test
```

The database tests run the actual SQL in a local PostgreSQL WASM instance with synthetic Auth roles and identities. The browser smoke test intercepts requests at a fictional Supabase origin and exercises the UI with the real JavaScript SDK. Neither replaces hosted verification. Before deploying against a real Supabase project, verify signup, confirmation link, sign-in, profile persistence, two separately authenticated accounts with isolated data, and sign-out on the real project using synthetic test records. Check Supabase Security Advisor for any project-specific findings.

For an automated hosted API smoke, create **two empty disposable confirmed test accounts** in Supabase Auth and inject their emails/passwords as `FINSIGHT_QA_A_EMAIL`, `FINSIGHT_QA_A_PASSWORD`, `FINSIGHT_QA_B_EMAIL`, `FINSIGHT_QA_B_PASSWORD` into the process environment. From `application/`, run `node --env-file=.env.local tests/hosted-smoke.mjs`. It refuses nonempty test workspaces, tests RLS and cross-owner foreign keys, removes only records it creates, and signs out. For an actual UI-to-hosted smoke, run `node --env-file=.env.local tests/hosted-browser-smoke.mjs` with those same empty test accounts and Chromium installed. It loads sample data explicitly, records and deletes a transaction through the UI, checks another account sees no data, and removes the sample rows. In restricted QA environments whose Chromium cannot trust the environment proxy CA, `FINSIGHT_QA_NODE_NETWORK_BRIDGE=1` forwards only project-origin requests through Node’s trusted HTTPS transport; data and auth still come from the real hosted service, not mocks. Verify a normal browser separately before production. Delete disposable accounts in the Supabase dashboard afterward. Never use real customer accounts or commit credentials.

## Deployment

Vercel root directory: `application`. Framework: Vite. Build command: `npm run build`. Output: `dist`. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as project environment variables; rebuild after changing them. Configure the exact Vercel preview/production auth redirect URLs in Supabase. Use a preview branch before merging into main.
