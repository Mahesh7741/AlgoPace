# AlgoPace

AlgoPace is a DSA practice tracker with Supabase accounts and synced progress. The question catalog is generated locally from a Striver A2Z folder and includes its topic, difficulty, question, approach, and C++ solution.

## Local setup

Requirements: Node.js 20.19+ or 22.12+, Python 3, and a Supabase project. The Supabase CLI is needed only to deploy the optional extension functions.

```powershell
npm install
Copy-Item .env.example .env.local
```

In `.env.local`, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project's API settings. These are the browser project URL and publishable/anon key; never put the service-role key in a `VITE_` variable.

## Configure Supabase

1. In Supabase SQL Editor, run every SQL file in `supabase/migrations/` in filename order.
2. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` using `.env.seed.example` as a reference. This key is only read by the local seed script and must never be committed or exposed to the browser.
3. Run `npm run seed:questions` to load the default catalog. The script reads `src/data/questions.json` and can be safely rerun.
4. Deploy the optional LeetCode pairing functions with the Supabase CLI:

   ```powershell
   supabase functions deploy extension-pair
   supabase functions deploy extension-sync --no-verify-jwt
   ```

   Supabase Edge Functions provide their project URL, anon key, and service-role key as server-side environment variables.
5. In **Authentication → Sign In / Providers**, configure and enable only Google and GitHub. Create OAuth apps with each provider and set their callback URL to `https://otorcrnzgcqvqxnysmom.supabase.co/auth/v1/callback`; enter each app's client ID and secret in Supabase. The app returns users to its current URL after provider authentication.

If Google or GitHub authentication returns to AlgoPace but the practice workspace cannot load, verify that `202612140003_user_sheets.sql` has been run after the earlier migrations. The app needs the `sheets`, `sheet_modules`, and `sheet_permissions` tables created by that migration.

The profile displays the signed-in user's Google or GitHub avatar in a circular image. If no valid profile image is available, it shows the user's initial instead.

### DSA sheets and sharing

For an existing Supabase project, do not rerun migrations it already has. Apply any unapplied migration in filename order; the user-sheet feature requires `202612140003_user_sheets.sql` before deploying the updated app.

The app starts with the public, admin-managed Striver A2Z sheet. Signed-in users can create private sheets, add and organize modules and questions, and optionally make a sheet public. Public sheets are readable by signed-in users unless the owner blocks a specific account; private sheets are visible only to their owner and explicitly invited accounts. Owners can invite an AlgoPace account by email as a Viewer or Editor, or block its access to a public sheet. Viewers can practice from a sheet; Editors can change its modules and questions. Practice records and notes remain private to each user.

To grant your account the admin role for managing the default sheet, sign in once with Google or GitHub, then run this in Supabase SQL Editor, replacing the example email with the email on your AlgoPace account:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'
from auth.users
where lower(email) = lower('you@example.com')
on conflict (user_id, role) do nothing;
```

The migration enforces sheet permissions with row-level security. The app never uses the service-role key. Questions are archived rather than deleted so existing practice history is retained.

### Development and static preview

The website uses the Next.js App Router and reusable React components.

```powershell
npm run dev
```

Open `http://localhost:3000`. To build and serve the GitHub Pages-compatible static export locally:

```powershell
npm run build
npm run preview
```

The static export is served at `http://127.0.0.1:4173`. Run the TypeScript tests with `npm test` and the catalog tests with `npm run test:catalog`. The `dev:next`, `build:next`, and `preview:next` commands remain as aliases for compatibility.

### Java REST API

The separate Spring Boot backend supports Supabase-token validation, user-owned sheets and permissions, and practice progress. Its setup, environment variables, and endpoint list are in [backend/README.md](./backend/README.md). The current Next.js app still reads and writes Supabase directly; GitHub Pages does not host the Java API.

## Free hosting with GitHub Pages

The GitHub Actions workflow builds the app and deploys it to the free GitHub Pages site for this public repository.

1. In repository **Settings → Pages**, set the source to **GitHub Actions**.
2. In **Settings → Secrets and variables → Actions → Variables**, add:
   - `VITE_SUPABASE_URL`: your Supabase project URL.
   - `VITE_SUPABASE_ANON_KEY`: your Supabase publishable/anon key. This key is intended for browser use; never add a service-role or secret key.
3. Push to `main` or run the **Deploy to GitHub Pages** workflow manually.
4. In Supabase **Authentication → URL Configuration**, set the site URL to `https://Mahesh7741.github.io/AlgoPace/` and add `https://Mahesh7741.github.io/AlgoPace/**` to the allowed redirect URLs.
5. In **Authentication → Sign In / Providers**, enable Google and GitHub with OAuth client credentials from their provider consoles. Set each provider app's callback URL to `https://otorcrnzgcqvqxnysmom.supabase.co/auth/v1/callback`.

The deployment URL is `https://Mahesh7741.github.io/AlgoPace/`.

## Local question sheet

The generated `src/data/questions.json` is intentionally excluded from this public repository because the supplied question folder has no redistribution license. To use the app with a local copy you have permission to use, generate and seed the catalog:

```powershell
python scripts/build_catalog.py "C:\path\to\Strivers-A2Z-DSA-Sheet-main"
python scripts/resolve_leetcode_links.py
npm run seed:questions
```

This creates an ignored local catalog from the 369 C++ files across 16 topics. The link resolver checks candidate slugs against LeetCode's public question metadata. Questions without a verified direct match use a LeetCode search link instead. Do not remove the ignore rule or publish the generated catalog unless you have permission to redistribute its contents.

## LeetCode extension

The optional Chrome/Edge extension watches only `leetcode.com/problems/*`. It reports a result only after you press **Submit** and the page displays **Accepted**. A matching verified or user-linked problem is then marked solved in your AlgoPace account. For questions that only have a LeetCode search link, open the exact problem once from the question dialog and save its LeetCode URL; accepted submissions for that mapped problem will sync automatically. Unmapped problems do not change progress.

1. Open AlgoPace, sign in, and choose **LeetCode** → **Generate pairing token**.
2. In Chrome/Edge, open `chrome://extensions` or `edge://extensions`, enable Developer mode, and choose **Load unpacked**. Select this project's `extension` folder.
3. Open the extension's Options page and paste in your Supabase project URL, publishable/anon key, and pairing token.
4. The pairing token is stored in this browser's extension storage. Generate a new one in AlgoPace to revoke and replace the old token.

The extension does not request or store your LeetCode password. Its token can update solved status for your AlgoPace account; protect it like a password.
