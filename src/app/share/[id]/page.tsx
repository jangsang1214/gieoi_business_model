import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export const metadata={title:"Prof. | 공유 기록",robots:{index:false,follow:false}};
export default async function SharePage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))notFound();
  const supabase=await createClient();
  const {data,error}=await supabase.rpc("prof_share_excerpt",{p_id:id});
  const row=Array.isArray(data)?data[0]:null;
  if(error||!row)notFound();
  return <main className="login-shell login-shell-v16"><section className="login-entry login-entry-v16"><div className="login-entry-inner">
    <Link href="/about" className="login-mobile-brand">Prof.</Link>
    <span className="eyebrow">{row.record_kind==="proof"?"PROOF · 성과":"JOURNEY · 과정"}</span>
    <h1>Prof.에서 공유한 기록</h1><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{row.excerpt}</p>
    <p className="meta">작성자가 외부 공유를 허용한 본문 일부입니다. 작성자 정보와 사진은 포함하지 않습니다.</p>
    <Link className="btn primary" href={`/login?next=${encodeURIComponent(`/record/${id}`)}`}>로그인하고 기록 보기</Link>
    <Link className="inline-action" href="/about">Prof. 알아보기 →</Link>
  </div></section></main>;
}
