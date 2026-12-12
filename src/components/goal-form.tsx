"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { nonNullFormText } from "@/lib/non-null-form-text";
import { mayDiscardSaveAttempt, sameGoalDraft, type GoalDraft } from "@/lib/save-recovery";

const allowedDomains = new Set(["business", "workout", "create", "study", "career", "lifestyle"]);

export function GoalForm({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [why,setWhy]=useState("");
  const [domainChoice,setDomainChoice]=useState("business");
  const [visibilityChoice,setVisibilityChoice]=useState("private");
  const [retryLocked,setRetryLocked]=useState(false);
  const inFlight=useRef(false);
  const pending=useRef<{id:string;payload:GoalDraft;ambiguous:boolean}|null>(null);
  const [error, setError] = useState("");
  const router = useRouter();

  // Open from the Home onboarding CTA, without repeatedly reopening on refresh.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("create") !== "goal") return;
    setError("");
    setOpen(true);
    url.searchParams.delete("create");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const title=draft.trim();
    const domain=domainChoice;
    const visibility=visibilityChoice;
    if (!title || title.length > 120 || !allowedDomains.has(domain)) {
      setError("목표 제목과 분야를 확인해 주세요.");
      return;
    }

    inFlight.current=true;
    setBusy(true); setError("");
    const payload:GoalDraft={owner_id:userId,domain,title,why:nonNullFormText(why),visibility,status:"active"};
    const attempt=pending.current ?? {id:crypto.randomUUID(),payload,ambiguous:false};
    pending.current=attempt;
    try {
      const db=createClient();
      const {error:insertError}=await db.from("goals").insert({id:attempt.id,...attempt.payload});
      if(insertError) {
        // A retry may hit a prior successful insert. Confirm exact owner + fields.
        const {data,error:readError}=await db.from("goals").select("owner_id,title,domain,why,visibility,status")
          .eq("id",attempt.id).eq("owner_id",userId).maybeSingle();
        if(readError || !sameGoalDraft(attempt.payload,data)) {
          if(!readError && !data && mayDiscardSaveAttempt(insertError.code,attempt.ambiguous)) {
            pending.current=null;setRetryLocked(false);
            setError("목표를 저장하지 못했습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요.");
            return;
          }
          throw new Error("Save not confirmed");
        }
      }
      pending.current=null;setRetryLocked(false);
      setDraft("");setWhy("");setDomainChoice("business");setVisibilityChoice("private");
      setOpen(false);router.refresh();
    } catch {
      attempt.ambiguous=true;setRetryLocked(true);
      setError("저장 결과를 확인하지 못했어요. 같은 목표를 다시 시도하면 중복 없이 확인합니다.");
    } finally {
      inFlight.current=false;setBusy(false);
    }
  }

  return <>
    <button type="button" className="btn primary" onClick={() => { if(!pending.current) setError(""); setOpen(true); }}>
      목표 추가
    </button>
    {open && <div className="overlay" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)setOpen(false);}}>
      <form className="sheet goal-v4" onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="prof-goal-title">
        <div className="grab" />
        <span className="prof-v20-sheet-kicker">01 / GOAL</span>
        <h2 id="prof-goal-title">새 목표</h2>
        <p className="prof-v20-goal-intro">먼저 이루고 싶은 목표 하나를 정하세요. 기록은 나중에 연결할 수 있어요.</p>
        <label className="field">어떤 목표를 이루고 싶나요?
          <input name="title" placeholder="예: 첫 제품 출시, 대회 본선 진출" maxLength={120} required disabled={busy || retryLocked}
            value={draft} onChange={event=>setDraft(event.target.value)}/>
        </label>
        <div className="onboarding-examples" aria-label="목표 예시">
          {["첫 프로젝트 출시하기","일주일에 3번 운동하기","한 달간 매일 공부하기"].map(example=><button
            type="button" className="btn secondary" key={example} onClick={()=>setDraft(example)} disabled={busy || retryLocked}>{example}</button>)}
        </div>
        <label className="field">분야
          <select name="domain" value={domainChoice} onChange={e=>setDomainChoice(e.target.value)} disabled={busy || retryLocked}>
            <option value="business">BUSINESS</option>
            <option value="workout">WORKOUT</option>
            <option value="create">CREATE</option>
            <option value="study">STUDY</option>
            <option value="career">CAREER</option>
            <option value="lifestyle">LIFESTYLE</option>
          </select>
        </label>
        <label className="field">메모 <span className="optional">선택</span>
          <textarea name="why" rows={3} maxLength={2000} value={why} onChange={e=>setWhy(e.target.value)} disabled={busy || retryLocked}
            placeholder="왜 이걸 하고 싶은지 짧게 남겨도 됩니다."/>
        </label>
        <label className="field">공개 범위
          <select name="visibility" value={visibilityChoice} onChange={e=>setVisibilityChoice(e.target.value)} disabled={busy || retryLocked}><option value="private">나만 보기</option><option value="public">회원에게 공개</option></select>
        </label>
        <p className="meta">목표는 나만 보도록 시작합니다. 공개 기록에 연결할 때도 비공개 목표 내용은 다른 사람에게 표시되지 않습니다.</p>
        {error && <p role="alert" className="error notice">{error}</p>}
        <div className="row">
          <button type="button" className="btn secondary full" disabled={busy}
            onClick={() => setOpen(false)}>취소</button>
          <button type="submit" className="btn primary full" disabled={busy}>
            {busy ? "저장 중..." : retryLocked ? "같은 목표 다시 시도" : "추가"}
          </button>
        </div>
      </form>
    </div>}
  </>;
}
