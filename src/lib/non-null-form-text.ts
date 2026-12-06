/**
 * Normalize optional text input for database TEXT NOT NULL columns with '' defaults.
 * An omitted/blank field must be an empty string, never NULL.
 */
export function nonNullFormText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
