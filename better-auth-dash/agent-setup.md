Add Better Auth Panel to this project. It is an admin dashboard that runs as a Better Auth plugin inside this app, at `/dashboard` under the Better Auth base path (normally `/api/auth/dashboard`).

Docs: https://better-auth-panel.bythanh.dev/llms.txt (read a linked page when you need more detail)

1. Look at the project first. Find the Better Auth config (the file that calls `betterAuth()`), the installed `better-auth` version, the package manager, the database adapter, and the route that serves Better Auth. If the project does not use Better Auth, stop and tell me.
2. `better-auth` must be 1.7 or later. If it is older, tell me what the update involves and ask before you update it.
3. Install `better-auth-panel` with the project's package manager. If the project has `better-auth-admin`, that is the old name of the same package: remove it and update its import.
4. Edit the existing Better Auth config. Keep every option and plugin that is already there:

   ```ts
   import { admin } from "better-auth/plugins";
   import { adminPanel } from "better-auth-panel/plugin";

   plugins: [
     // ...existing plugins
     admin(), // required: add it only if it is missing
     adminPanel(),
   ]
   ```

   Do not add `organization()` unless I ask for it. If it is there already, the dashboard also shows organizations.
5. If admins sign in with anything other than email and password (social login, passkeys, two-factor), or the app has its own login page, set `adminPanel({ loginUrl: "/login" })` with the app's real path. That page must send people back to the `callbackURL` query parameter after sign-in.
6. The dashboard itself adds no tables. If you added `admin()`, it needs new columns on the user and session tables:
   - built-in database adapter: `npx auth@latest migrate`
   - Drizzle or Prisma: `npx auth@latest generate`, then the project's own migration command

   Show me the change and ask before you run a migration. Never run one against a production database.
7. The dashboard needs no route of its own. Check that the Better Auth route passes on GET and POST for every path below its base path, and that no middleware or proxy blocks `/api/auth/dashboard`.
8. Run the project's type check. Start the app and check that `/api/auth/dashboard` returns the dashboard page with status 200.

Do not turn on `auditLog` or `analytics` without asking: they add tables. Do not make anyone an admin yourself and do not change user data.

When you are done, tell me what you changed, and how to become the first admin: sign up in the app, open the dashboard with that account, click "Write a code to the server log", and enter the code from the server's log within 15 minutes.
