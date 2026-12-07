import { safeNextPath } from "@/lib/safe-next-path";
import { LoginForm } from "@/components/login-form";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { getLocale } from "@/lib/i18n-server";
import { messagesFor } from "@/lib/i18n";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }>  }) {
  const { error: routeError, next } = await searchParams;
  const candidate=safeNextPath(next);
  const nextPath=/^\/record\/[0-9a-f-]{36}(?:#comments)?$/i.test(candidate)?candidate:"/";
  const locale = await getLocale();
  const t = messagesFor(locale).auth;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) redirect(nextPath);

  return (
    <main className="login-shell login-shell-v16">
      <section className="login-story login-story-v16" aria-label="Prof. Introduction">
        <div className="login-brand">Prof.</div>
        <div className="login-copy login-copy-v16">
          <span className="eyebrow">Prof.</span>
          <h1>{t.hero.split("\n").map((line, index) => <span key={line}>{index > 0 && <br/>}{line}</span>)}</h1>
          <p>{t.heroDesc}</p>
        </div>
        <div className="login-story-foot-v16">
          <span>{t.story[0]}</span><span aria-hidden="true">·</span><span>{t.story[1]}</span>
          <span aria-hidden="true">·</span><span>{t.story[2]}</span>
        </div>
      </section>

      <section className="login-entry login-entry-v16">
        <div className="login-entry-inner">
          <div className="login-locale"><LocaleSwitcher locale={locale} compact /></div>
          <div className="login-mobile-brand">Prof.</div>
          <div className="login-entry-head login-entry-head-v16">
            <h2>{t.welcome}</h2>
            <p>{t.subtitle}</p>
          </div>
          <LoginForm locale={locale} authError={routeError === "confirm"} nextPath={nextPath} />
        </div>
      </section>
    </main>
  );
}
