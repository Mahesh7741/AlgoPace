export function formatWorkspaceLoadError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
    ? error.code
    : "";
  if (code === "PGRST205" || code === "PGRST202") {
    return "The Supabase project is missing the DSA sheets database setup. In Supabase SQL Editor, run supabase/migrations/202612140003_user_sheets.sql after any earlier migrations, then select Retry loading.";
  }
  return `Could not load your practice data: ${message}`;
}
