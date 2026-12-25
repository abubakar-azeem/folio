# Folio | Windows setup, project tour and Vercel deployment

Use the [Vercel source ZIP](https://drive.google.com/file/d/18cHS2LLUnuQt1EXp1oRPY7Em8YJBC-22/view?usp=drivesdk) for this guide. The [existing public demo](https://folio-ajaia-aa26.abubakar-aze-9270.chatgpt.site) uses Cloudflare D1. Vercel runs a separate Next.js build with Turso. Documents, browser profiles and links do not transfer between deployments.

## 1. Start on your laptop

Install [Node.js 24](https://nodejs.org/en/download) with npm. Install [Git for Windows](https://git-scm.com/download/win) for the GitHub step. Extract the ZIP. Open the folder containing package.json, click the File Explorer address bar, type cmd and press Enter. Run one line at a time.

```bat
node -v
npm -v
npm ci
npm run db:init
npm test
npm run build
npm start -- --hostname 127.0.0.1
```

Open [Folio locally](http://127.0.0.1:3000). Keep CMD open. Ctrl+C stops the server. To restart the same build, run the final command again. When editing code, use npm run dev -- --hostname 127.0.0.1 instead of the last two commands.

You do not need Turso or an environment file for the local test. Leave both TURSO variables unset. The initialization script creates folio.db in the project folder and adds the two tables. Running it again keeps your rows. The first workspace load adds the sample documents. Tests use a separate temporary database.

## 2. What the app does

- Create a document, click the title to rename it, and press Enter to write. Search titles from the sidebar. The footer counts words.
- Select text for bold, italic or underline. Text style offers paragraph and two heading levels. Use bullet or numbered lists, alignment, undo, redo and clear inline formatting.
- Autosave waits 700 milliseconds after typing. Ctrl+S saves immediately. Wait for Saved before refreshing. A stale save is rejected. Copy unsaved changes before refreshing to recover.
- Import .txt creates a separate editable document named after the file. It accepts UTF-8 plain text up to 65,536 bytes (64 KB). The original file is not stored. Pasting inserts plain text.
- My documents lists owned drafts. Shared with me lists other people's drafts that the selected profile can access.
- Owners can grant, change or revoke permissions. Editors can rename and write. Viewers can read. The server checks the role that belongs to the selected demo identity. There are no passwords or verified accounts.

## 3. Test a realistic handoff

1. Start as Maya Chen. Create “Friday checklist”. Add a heading, an emphasized sentence and both list types. Wait for Saved and refresh.
2. Open Share. In Demo profiles set Sam Rivera to Can edit and Lina Ahmed to Can view. Click Save permissions.
3. Switch to Sam using the bottom-left profile menu in the same browser. Open the checklist under Shared with me, add a line and wait for Saved.
4. Switch to Lina. Confirm the update appears and that the title and body cannot be edited. Return to Maya, remove Lina’s access, save and switch back to Lina.
5. Try the included Interview notes.txt. Edit it, wait for Saved and reopen it. A .csv or a 65,537-byte text file should be rejected.
6. On the hosted site, Maya can also choose Share → Create link beside Can view or Can edit. Copy the full link and open it in a private window. Revoke it and reload the guest window. The other role’s link remains separate.

**Important limitation.** Each browser creates its own workspace key. Selecting Sam on another device does not open Maya’s workspace. Send a document link for another device. Anyone who receives a link can forward it. The same three accounts do not automatically share data across browsers. There is no email invitation, verified login, live typing or automatic merge. Refresh for other people's edits. Use sample data only. A local 127.0.0.1 link works only on the same computer.

## 4. How the code works

| File or folder | Responsibility |
| --- | --- |
| app/page.tsx | Handles documents, profile switching, import, sharing, search, save state and keyboard shortcuts. |
| app/editor.tsx | Applies browser editing commands and reconstructs allowed formatting before save and display. |
| app/model.ts | Defines Maya, Sam and Lina, the sample documents and role lookup. |
| app/links.tsx | Creates, copies and revokes guest URLs. |
| app/api/docs/route.ts | Handles POST /api/docs. Checks input, permissions and the saved version before updating. |
| app/database.ts | Connects to local SQLite or remote Turso through the libSQL client. |
| drizzle/0000_documents.sql | Stores workspace, ID, owner, title, formatted body, permissions, version and update time. |
| drizzle/0001_links.sql | Stores a separate token for each document and guest role. |
| scripts/init.mjs | Creates both tables if missing. |
| tests/docs.test.mjs | Exercises the API in a temporary local database. |
| vercel.json | Runs database initialization before the Next.js build. |

Example: Maya and Sam both open version 3. Sam saves first, which advances the database to version 4. Maya’s update still expects version 3, so the server returns HTTP 409 and leaves Sam’s edit intact. This keeps the implementation small while protecting against silent overwrites.

## 5. Push to GitHub from CMD

Create a new empty repository at [GitHub](https://github.com/new), for example folio. Leave README, license and gitignore unchecked. In the project folder run the following. Replace YOUR_USERNAME with your GitHub username.

```bat
git init
git add .
git status --short
```

Check the staged list. Do not upload .env files, tokens, folio.db, node_modules or .next. The included .gitignore excludes these. Then run the following.

```bat
git commit -m "Add Folio collaborative editor"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/folio.git
git push -u origin main
```

## 6. Connect the database and deploy

1. Sign in to [Turso](https://app.turso.tech). Create a dedicated database for Folio. Open the database and copy its libsql:// URL. Generate a database auth token with read and write permissions. The build also creates tables.
2. Open [Vercel New Project](https://vercel.com/new). Import your GitHub repository. Choose Next.js and the directory containing package.json and vercel.json.
3. In Environment Variables, add the two variables below for Production. Use the actual values without quotation marks. If deploying previews, configure Preview separately with a separate test database.
4. Use the included build configuration. Click Deploy. The build runs npm run db:init followed by npm run build. The app reads the same variables at runtime. No manual SQL paste is needed.
5. Open the production URL in a private browser window. Verify reviewer access, save a sample and reload. Test a new guest link on a second device. Use this production URL in your submission only after these checks.

| Variable | Value |
| --- | --- |
| TURSO_DATABASE_URL | The database URL beginning with libsql:// |
| TURSO_AUTH_TOKEN | The database token, kept private |

Never put the token in the browser, README, GitHub repository or screenshots. Do not prefix either name with NEXT_PUBLIC_. If you change a Vercel variable, redeploy. If you already use the Turso CLI, these commands retrieve the URL and create a token for a database named folio.

```sh
turso db show --url folio
turso db tokens create folio
```

## 7. Troubleshooting and verification

| Symptom | Check |
| --- | --- |
| npm cannot find package.json | Open CMD in the extracted project root. |
| Missing documents table | Stop the app and run npm run db:init from the same folder. |
| Local startup fails to detect the network | Use the explicit hostname command in section 1. |
| Port 3000 is occupied | Run npm start -- --hostname 127.0.0.1 --port 3001 and open port 3001. |
| Deployment fails at db:init | Check the URL, token permissions and Vercel environment selection. Redeploy. |
| Another device shows different documents | Use the complete shared link, including the #share portion. |
| Old published links do not work on Vercel | Create new links on the new deployment. Each deployment has its own database. |

Verified on Linux with Node.js 24 from the extracted Vercel ZIP: dependency installation, local schema initialization, four passing tests, production build, local HTTP 200, document creation, a viewer grant and reading back a numbered list as the viewer. Plain npm start failed to detect network interfaces in the test environment. The explicit hostname command worked.

NOT VERIFIED: Windows execution, your GitHub push, a live Turso connection, deployment to your Vercel account and physical second-device testing.

Official references: [Vercel Git imports](https://vercel.com/docs/git), [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables), [Turso database credentials](https://docs.turso.tech/sdk/php/quickstart).
