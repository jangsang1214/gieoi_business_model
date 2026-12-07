"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";

export function StartDmButton({ me, target, locale = "ko" }: { me: string; target: string; locale?: Locale }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function start() {
    if (busy || me===target) return;
    setError("");
    setBusy(true);
    const supabase = createClient();
    const { data: existing, error: lookupError } = await supabase
      .from("conversations")
      .select("id")
      .eq("kind", "dm")
      .contains("participant_ids", [me, target])
      .limit(1)
      .maybeSingle();

    if (lookupError) { setBusy(false); setError(locale==="en"?"Could not open messages.":"메시지를 열지 못했어요."); return; }
    if (existing?.id) {
      setBusy(false);
      router.push(`/messages/${existing.id}`);
      return;
    }

    const { data, error: createError } = await supabase
      .from("conversations")
      .insert({ kind: "dm", participant_ids: [me, target].sort(), created_by: me })
      .select("id")
      .single();

    setBusy(false);
    if (data?.id) router.push(`/messages/${data.id}`);
    else if (createError) setError(locale==="en"?"Could not create this conversation.":"대화를 시작하지 못했어요.");
  }

  return <><button className="btn secondary" disabled={busy} onClick={start}>{busy ? (locale === "en" ? "Opening..." : "여는 중") : (locale === "en" ? "Message" : "메시지")}</button>{error && <span role="alert" className="meta">{error}</span>}</>;
}
