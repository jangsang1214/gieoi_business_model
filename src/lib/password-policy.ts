/** Supabase bcrypt uses a 72-byte limit; JS string length alone is not sufficient. */
export function validNewPassword(password: string): boolean {
  return Array.from(password).length >= 8 && new TextEncoder().encode(password).length <= 72;
}
