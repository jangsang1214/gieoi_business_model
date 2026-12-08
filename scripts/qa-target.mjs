// Deliberately fail closed: never accept the production project, service-role
// keys, unrelated hosts, or inherited app credentials.
export const PRODUCTION_REF = "vujsypswodybgrslhpqv";
export function qaTarget(env) {
  if (env.PROF_QA_DISPOSABLE !== "YES_WRITE_DISPOSABLE_QA") {
    throw new Error("Explicit disposable QA write opt-in required");
  }
  let url;
  try { url = new URL(env.PROF_QA_URL); } catch { throw new Error("Invalid PROF_QA_URL"); }
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error("Use an unadorned Supabase project origin");
  }
  const local = url.protocol === "http:" && url.hostname === "127.0.0.1" && url.port === "54321";
  const ref = /^([a-z0-9]{20})\.supabase\.co$/.exec(url.hostname)?.[1];
  if (ref === PRODUCTION_REF) throw new Error("Production project is forbidden");
  if (!local && !(url.protocol === "https:" && !url.port && ref && env.PROF_QA_STAGING_REF === ref)) {
    throw new Error("Use local Supabase or an explicitly identified disposable staging project");
  }
  const key = env.PROF_QA_PUBLISHABLE_KEY || "";
  let anon = key.startsWith("sb_publishable_");
  if (!anon) {
    try { anon = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "anon"; } catch {}
  }
  if (!anon) throw new Error("Use a publishable/anon key, never a privileged key");
  const accounts = ["A", "B", "C"].map(suffix => ({
    email: env["PROF_QA_EMAIL_" + suffix] || "",
    password: env["PROF_QA_PASSWORD_" + suffix] || "",
  }));
  if (accounts.some(a => !/^prof-qa-[^@]+@[^@]+$/i.test(a.email) || !a.password) ||
      new Set(accounts.map(a=>a.email.toLowerCase())).size !== accounts.length) {
    throw new Error("Three distinct pre-provisioned prof-qa-* disposable accounts are required");
  }
  return { url: url.origin, key, accounts };
}
