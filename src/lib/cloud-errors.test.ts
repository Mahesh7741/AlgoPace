import { describe, expect, it } from "vitest";
import { formatWorkspaceLoadError } from "./cloud-errors";

describe("workspace loading errors", () => {
  it("explains how to apply the missing Supabase sheet schema", () => {
    expect(formatWorkspaceLoadError({
      code: "PGRST205",
      message: "Could not find the table 'public.sheets' in the schema cache",
    })).toContain("202612140003_user_sheets.sql");
  });

  it("preserves actionable errors unrelated to the sheet migration", () => {
    expect(formatWorkspaceLoadError(new Error("permission denied"))).toBe(
      "Could not load your practice data: permission denied",
    );
  });
});
