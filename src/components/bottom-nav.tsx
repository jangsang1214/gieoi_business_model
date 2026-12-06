"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { messagesFor, type Locale } from "@/lib/i18n";

const desktopItems = [
  ["/", "home", "home"], ["/explore", "explore", "search"],
  ["/team", "team", "team"], ["/opportunity", "opportunity", "opportunity"],
  ["/messages", "messages", "message"], ["/notifications", "notifications", "bell"],
  ["/profile", "profile", "profile"],
] as const;

// Four navigation destinations and one central compose action. TEAM and Opportunity stay in Explore.
const mobileItems = [
  ["/", "home", "home"], ["/explore", "explore", "search"],
  ["/messages", "messages", "message"], ["/profile", "profile", "profile"],
] as const;

function NavIcon({ name }: { name: string }) {
  if (name === "home") return <svg viewBox="0 0 24 24"><path d="M3.8 10.5 12 3.6l8.2 6.9v9H15v-5.1H9v5.1H3.8z"/></svg>;
  if (name === "search") return <svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 4.2 4.2"/></svg>;
  if (name === "team") return <svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3.5 19c.4-4 2.6-6 5.5-6s5.1 2 5.5 6M14 14c3.5 0 5.4 1.8 5.8 5"/></svg>;
  if (name === "opportunity") return <svg viewBox="0 0 24 24"><path d="M5.2 18.8 18.8 5.2M9.2 5.2h9.6v9.6"/></svg>;
  if (name === "bell") return <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9ZM10 21h4"/></svg>;
  if (name === "message") return <svg viewBox="0 0 24 24"><path d="M4 5.5h16v11H9l-5 3z"/></svg>;
  return <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.4"/><path d="M5.5 20c.4-4.5 2.8-7 6.5-7s6.1 2.5 6.5 7"/></svg>;
}

function activeFor(path: string, href: string, mobile = false) {
  if (mobile && href === "/explore") return ["/explore","/team","/opportunity"].some(base => path === base || path.startsWith(base + "/"));
  if (mobile && href === "/profile") return ["/profile","/goal","/proof","/settings"].some(base => path === base || path.startsWith(base + "/"));
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

function ActiveLink({ href, label, icon, locale }: { href: string; label: string; icon: string; locale: Locale }) {
  const t = messagesFor(locale);
  const path = usePathname();
  const active = activeFor(path, href, true);
  return (
    <Link href={href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
      <span className="nav-icon" aria-hidden="true"><NavIcon name={icon} /></span>
      <span>{label === "profile" && locale === "ko" ? "프로필" : t.nav[label as keyof typeof t.nav]}</span>
    </Link>
  );
}

export function DesktopNav({ locale }: { locale: Locale }) {
  const t = messagesFor(locale);
  const path = usePathname();
  return (
    <>
      <nav className="rail-nav" aria-label={locale === "en" ? "Main navigation" : "주요 메뉴"}>
        {desktopItems.map(([href, label, icon]) => {
          const active = activeFor(path, href);
          return (
            <Link key={href} href={href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
              <span className="nav-icon"><NavIcon name={icon} /></span>
              <span className="rail-label">{t.nav[label as keyof typeof t.nav]}</span>
            </Link>
          );
        })}
      </nav>
      <div className="rail-spacer" />
      <div className="rail-bottom">
        <Link href="/settings" className={path.startsWith("/settings") ? "active" : ""}>
          <span className="nav-icon"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M19 12a7 7 0 0 0-.08-1l2-1.55-2-3.46-2.46.99a7 7 0 0 0-1.72-1L14.4 3h-4.8l-.34 2.98a7 7 0 0 0-1.72 1L5.08 6l-2 3.46L5.08 11A7 7 0 0 0 5 12c0 .34.03.68.08 1l-2 1.55 2 3.46 2.46-.99a7 7 0 0 0 1.72 1L9.6 21h4.8l.34-2.98a7 7 0 0 0 1.72-1l2.46.99 2-3.46L18.92 13c.05-.32.08-.66.08-1Z"/></svg></span>
          <span className="rail-label">{t.nav.settings}</span>
        </Link>
      </div>
    </>
  );
}

export function BottomNav({ locale }: { locale: Locale }) {
  return (
    <nav className="bottom-nav" aria-label={locale === "en" ? "Main navigation" : "주요 메뉴"}>
      {mobileItems.slice(0, 2).map(([href, label, icon]) => <ActiveLink key={href} href={href} label={label} icon={icon} locale={locale} />)}
      <button type="button" className="prof-nav-compose" aria-haspopup="dialog"
        onClick={() => window.dispatchEvent(new CustomEvent("gieoi:compose", {detail:{type:"journey"}}))}>
        <span className="prof-nav-compose-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>
        <span>{locale === "en" ? "Record" : "기록"}</span>
      </button>
      {mobileItems.slice(2).map(([href, label, icon]) => <ActiveLink key={href} href={href} label={label} icon={icon} locale={locale} />)}
    </nav>
  );
}
