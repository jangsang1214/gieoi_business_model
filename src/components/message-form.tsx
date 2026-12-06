"use client";
import { FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { messagesFor, type Locale } from "@/lib/i18n";

export function MessageForm({ conversationId, userId, locale = "ko" }: { conversationId: string; userId: string; locale?: Locale }) {
  const t = messagesFor(locale).messages;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const sending = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    const body = text.trim();
    try {
      const { error: sendError } = await createClient().from("messages")
        .insert({ conversation_id: conversationId, sender_id: userId, body, message_type: "text" });
      if (sendError) throw sendError;
      setText(""); router.refresh();
    } catch { setError(t.sendError); }
    finally { sending.current = false; setBusy(false); }
  }

  return <form className="message-compose" onSubmit={submit} aria-busy={busy}>
    <input value={text} onChange={(e) => setText(e.target.value)} aria-label={t.writePlaceholder} placeholder={t.writePlaceholder} readOnly={busy} maxLength={4000} />
    <button className="btn primary" type="submit" disabled={busy || !text.trim()}>{busy ? t.sending : t.send}</button>
    {error && <div role="alert" className="error notice">{error}</div>}
  </form>;
}
