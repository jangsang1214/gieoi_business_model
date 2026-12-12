"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
export function ExternalShareControl({recordId,userId,initial,eligible}:{recordId:string;userId:string;initial:boolean;eligible:boolean}) {
  const [enabled,setEnabled]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const router=useRouter();
  if(!eligible&&!enabled)return null;
  async function toggle(){if(busy)return;setBusy(true);setError("");
    try {const {data,error}=await createClient().from("records").update({external_share_enabled:!enabled})
       .eq("id",recordId).eq("author_id",userId).select("external_share_enabled").single();
      if(error||!data)throw error||new Error("unknown");setEnabled(Boolean(data.external_share_enabled));router.refresh();
    } catch {setError("외부 공유 설정을 저장하지 못했습니다.");}finally{setBusy(false);}
  }
  return <section className="discover-section"><h3>외부 공유</h3>
    <p className="meta">허용하면 로그인하지 않은 사람도 링크에서 기록 본문 앞 500자를 읽을 수 있어요. 사진, 프로필과 비공개 목표는 공유하지 않습니다. 내용 수정 또는 비공개 전환 시 공유가 해제됩니다.</p>
    <button className="btn secondary" type="button" disabled={busy} onClick={toggle}>{enabled?"외부 공유 해제":"외부 공유 허용"}</button>
    {enabled&&<p><a className="inline-action" href={`/share/${recordId}`}>외부 공유 링크 열기 ↗</a></p>}
    {error&&<p role="alert" className="error">{error}</p>}
  </section>;
}
