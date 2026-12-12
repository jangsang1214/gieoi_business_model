"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Locale } from "@/lib/i18n";
import { validNewPassword } from "@/lib/password-policy";

export function ResetPasswordForm({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (!validNewPassword(password)) {
      setError(en ? "Use at least 8 characters and at most 72 UTF-8 bytes." : "비밀번호는 8자 이상, UTF-8 기준 72바이트 이하로 입력해 주세요.");
      return;
    }
    if (password !== confirm) {
      setError(en ? "Passwords do not match." : "비밀번호가 서로 다릅니다.");
      return;
    }

    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: changeError } = await supabase.auth.updateUser({ password });
      if (changeError) {
        setError(en ? "Could not change your password. Try the recovery link again." : "비밀번호를 변경하지 못했습니다. 복구 링크를 다시 확인해 주세요.");
        return;
      }
      // Revoke the recovery session; ask the user to log in with the new password.
      const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
      setDone(true);
      if (signOutError) setError(en ? "Password changed, but session revocation could not be confirmed. Sign out before continuing." : "비밀번호는 변경됐지만 세션 종료를 확인하지 못했어요. 계속하기 전에 로그아웃해 주세요.");
    } catch {
      setError(en ? "Connection problem. Try again." : "연결에 문제가 생겼습니다. 다시 시도해 주세요.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (done) return <div className="auth-panel">
    <p role="status" className="success auth-message">
      {en ? "Your password has been changed. Sign in to continue." : "비밀번호를 변경했습니다. 다시 로그인해 주세요."}
    </p>
    {error && <p role="alert" className="error auth-message">{error}</p>}
    <Link className="auth-submit" href="/login">{en ? "Log in" : "로그인"}</Link>
  </div>;

  return <div className="auth-panel"><form className="auth-form" onSubmit={submit}>
    <label className="auth-field">
      <span>{en ? "New password" : "새 비밀번호"}</span>
      <input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required disabled={busy}/>
    </label>
    <label className="auth-field">
      <span>{en ? "Confirm new password" : "새 비밀번호 확인"}</span>
      <input name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={72} required disabled={busy}/>
    </label>
    {error && <p role="alert" className="error auth-message">{error}</p>}
    <button className="auth-submit" disabled={busy} type="submit">
      {busy ? (en ? "Updating..." : "변경 중...") : (en ? "Update password" : "비밀번호 변경")}
    </button>
  </form></div>;
}
