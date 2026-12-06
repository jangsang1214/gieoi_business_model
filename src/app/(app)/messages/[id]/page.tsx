import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "@/lib/i18n-server";
import { messagesFor } from "@/lib/i18n";
import { requireUser } from "@/lib/auth";
import { MessageForm } from "@/components/message-form";
import { ReportButton } from "@/components/report-button";
import { ThreadScrollAnchor } from "@/components/thread-scroll-anchor";
import { MessageThreadRealtime } from "@/components/message-thread-realtime";

export default async function Thread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId } = await requireUser();
  const locale = await getLocale();
  const t = messagesFor(locale).messages;
  const { data: conv } = await supabase.from("conversations").select("id,kind,title,participant_ids,team_id,teams(id,name)").eq("id", id).maybeSingle();
  if (!conv) notFound();
  const otherId = conv.kind === "dm" && Array.isArray(conv.participant_ids)
    ? conv.participant_ids.find((person: string) => person !== userId) : null;
  const { data: other } = otherId ? await supabase.from("profiles").select("display_name,handle").eq("id", otherId).maybeSingle() : { data: null };
  const { data: messages } = await supabase.from("messages").select("id,body,sender_id,created_at,message_type,payload").eq("conversation_id", id).order("created_at",{ascending:false}).limit(100);

  return <>
    <MessageThreadRealtime conversationId={id}/>
    <header className="utility-head thread-head">
      <div><Link href="/messages" className="meta">← {t.title}</Link><h1>{(conv as any).teams?.name || conv.title || other?.display_name || other?.handle || (locale === "en" ? "Direct Message" : "메시지")}</h1></div>
      {(conv as any).team_id && <Link href={`/team/${(conv as any).team_id}`} className="btn secondary">{t.teamView}</Link>}
    </header>
    <div className="message-list">{messages?.slice().reverse().map((m: any) => {
      const proposalTeamId = m.message_type === "team_proposal" ? m.payload?.team_id : null;
      const proposalTeamName = m.message_type === "team_proposal" ? m.payload?.team_name : null;
      const inquiryId = m.message_type === "opportunity_inquiry" && typeof m.payload?.opportunity_id === "string"
        && /^[0-9a-f-]{36}$/i.test(m.payload.opportunity_id) ? m.payload.opportunity_id : null;
      const inquiryTitle = m.message_type === "opportunity_inquiry" && typeof m.payload?.opportunity_title === "string"
        ? m.payload.opportunity_title : t.inquiry;
      return <div className={m.sender_id === userId ? "msg me" : "msg"} key={m.id}>
        <div className="bubble">{proposalTeamId && <Link href={`/team/${proposalTeamId}`} className="proposal-chip">TEAM · {proposalTeamName || "제안"}</Link>}
          {inquiryId && <Link href={`/opportunity/${inquiryId}`} className="proposal-chip">기회 · {inquiryTitle}</Link>}
          <div>{m.body}</div></div>{m.sender_id !== userId && <ReportButton userId={userId} targetType="message" targetId={m.id}/>} 
      </div>;
    })}<ThreadScrollAnchor key={id} lastId={messages?.[0]?.id??""} ownLast={messages?.[0]?.sender_id===userId} locale={locale}/></div>
    <MessageForm conversationId={id} userId={userId} locale={locale} />
  </>;
}
