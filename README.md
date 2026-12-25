# Folio for Vercel

This independent build runs the Next.js app and API on Vercel. It uses Turso (libSQL) for persisted cloud data. It has no dependency on the original hosted app. Existing data and links do not migrate. Create new documents and links on your chosen deployment.

## Deploy

1. Extract this ZIP. Push the contents to a GitHub repository with package.json and vercel.json at the repository root. Do not commit credentials.
2. Create a database in https://app.turso.tech and obtain its libsql:// database URL and database authentication token. Use a separate database for this project.
3. Import the repository at https://vercel.com/new as a Next.js project. Add two server environment variables before deploying.

| Name | Value |
| --- | --- |
| TURSO_DATABASE_URL | Your database URL, starting with libsql:// |
| TURSO_AUTH_TOKEN | A database token with read and write access |

4. Deploy. The build initializes both tables if missing. Set the same variable names for each environment you deploy to, using a separate database for previews. Never add a NEXT_PUBLIC_ prefix.
5. Open the production URL in a private window to confirm access. Create a document and wait for Saved. Under Share choose Create link for Can edit. Copy that URL into another browser. Edit and save, then reload the owner tab. Revoke the link and verify that it stops working on reload.

## Local run without a cloud account

Use Node.js 24. With no Turso variables set the database defaults to a local folio.db file.

```sh
npm ci
npm run db:init
npm test
npm run build
npm start
```

Open http://localhost:3000. For development use npm run dev instead of build and start.

## Scope

The owner is a simulated profile in the original browser. Each link grants access to one document. Viewers cannot write and editors cannot grant new roles. Anyone holding the link can forward it. Revoke it to stop future access. Changes appear after refresh and conflicting saves are rejected. Use only sample content. Import supports UTF-8 .txt files up to 64 KB.

The local build and four tests use the same SQL statements as the Turso deployment. A live Turso connection and Vercel deployment require your own accounts.
