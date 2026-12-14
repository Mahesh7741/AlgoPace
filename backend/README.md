# AlgoPace Java API

This Spring Boot 4 REST API uses the existing Supabase project for sign-in and data storage. It validates each bearer token through Supabase Auth, then calls PostgREST with that same user's token. Supabase row-level security therefore remains in force; the service does not use or require a service-role key.

## Run locally

Requirements: Java 21 and PowerShell on Windows. The Maven Wrapper downloads Maven the first time it is run.

```powershell
$env:SUPABASE_URL = "https://your-project.supabase.co"
$env:SUPABASE_ANON_KEY = "your-publishable-or-anon-key"
.\mvnw.cmd spring-boot:run
```

The API listens on `http://localhost:8080`. Use `ALLOWED_ORIGINS` for a comma-separated list of browser origins when running outside local development; the default permits `http://localhost:3000` and `http://127.0.0.1:3000`.

The Supabase migrations in `../supabase/migrations/` must already be applied to the project. In particular, user-created sheets require `202612140003_user_sheets.sql`. Apply migrations through your normal Supabase process; this service does not apply or modify remote schema.

Run backend tests with:

```powershell
.\mvnw.cmd test
```

## API

All routes except `GET /api/v1/health` require `Authorization: Bearer <Supabase access token>`.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/me` | Return the authenticated Supabase user |
| `GET` | `/api/v1/sheets` | List sheets accessible under the user's RLS policies |
| `GET` | `/api/v1/sheets/{sheetId}/workspace` | Load sheet, catalog, permissions, progress, and edit flags |
| `GET` | `/api/v1/sheets/{sheetId}/catalog?includeArchived=false` | Load modules and questions |
| `POST`, `PATCH` | `/api/v1/sheets` and `/api/v1/sheets/{sheetId}` | Create or update a sheet |
| `POST`, `PATCH` | `/api/v1/sheets/{sheetId}/modules...` | Create, update, or archive a module |
| `POST`, `PATCH` | `/api/v1/sheets/{sheetId}/questions...` | Create, update, or archive a question |
| `GET`, `POST`, `DELETE` | `/api/v1/sheets/{sheetId}/permissions...` | List, grant, or revoke sheet access |
| `GET` | `/api/v1/progress` | Load the signed-in user's practice records and daily goal |
| `PUT` | `/api/v1/progress/{questionId}` | Save one practice record |
| `PUT` | `/api/v1/settings/daily-goal` | Save the signed-in user's daily goal |

The Next.js frontend still uses its existing direct Supabase data path; this API is a separate service and is not yet configured as the frontend's data source. GitHub Pages can host the static frontend but cannot run this Java service.
