"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { messagesFor, type Locale } from "@/lib/i18n";
import { mayDiscardSaveAttempt } from "@/lib/save-recovery";

const domains = ["business", "workout", "create", "study", "career", "lifestyle"];
const types = ["journey", "proof"];
const MAX_IMAGES = 4;
const MAX_SIZE = 5 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
};
type LinkOption = { id: string; title?: string; name?: string; domain?: string };
type Preview = { url: string; name: string };

export function RecordComposer({ userId, locale = "ko" }: { userId: string; locale?: Locale }) {
  const t = messagesFor(locale).compose;
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [domain, setDomain] = useState("business");
  const [type, setType] = useState("journey");
  const [goalId, setGoalId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [visibility, setVisibility] = useState("private");
  const [goals, setGoals] = useState<LinkOption[]>([]);
  const [teams, setTeams] = useState<LinkOption[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<Preview[]>([]);
  const [inputKey, setInputKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pending = useRef<{ id: string; media: {path:string;type:string}[]; fingerprint:string; ambiguous:boolean } | null>(null);
  const submitting = useRef(false);
  const domainSelected = useRef(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const openComposer = (event: Event) => {
      const detail = (event as CustomEvent<{ type?: string; goalId?: string; teamId?: string }>).detail;
      if (pending.current || submitting.current) { setOpen(true); return; }
      setType(detail?.type && types.includes(detail.type) ? detail.type : "journey");
      setGoalId(detail?.goalId || "");
      setTeamId(detail?.teamId || "");
      setVisibility("private"); domainSelected.current=false;
      setOpen(true);
    };
    window.addEventListener("gieoi:compose", openComposer);
    return () => window.removeEventListener("gieoi:compose", openComposer);
  }, []);

  useEffect(() => {
    const next = files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) }));
    setPreviews(next);
    return () => next.forEach((preview) => URL.revokeObjectURL(preview.url));
  }, [files]);

  useEffect(() => {
    if (!open || pending.current) return;
    let cancelled=false;
    const loadLinks = async () => {
      const supabase = createClient();
      const [{ data: goalRows }, { data: memberships }, { data: profile }] = await Promise.all([
        supabase.from("goals").select("id,title,domain").eq("owner_id", userId).eq("status", "active").order("created_at", { ascending: false }),
        supabase.from("team_members").select("team_id,teams(id,name)").eq("user_id", userId).eq("status", "active"),
        supabase.from("profiles").select("primary_domains").eq("id", userId).maybeSingle(),
      ]);
      if(cancelled || pending.current) return;
      setGoals(goalRows || []);
      setTeams((memberships || []).map((m: any) => m.teams).filter(Boolean));
      // Default new records to the user's interests instead of BUSINESS.
      if (!domainSelected.current) {
        const selectedGoal = (goalRows || []).find(g => g.id === goalId) || ((goalRows || []).length === 1 ? goalRows![0] : undefined);
        if (!goalId && selectedGoal) setGoalId(selectedGoal.id);
        const preferred = selectedGoal?.domain || profile?.primary_domains?.find((d: string) => domains.includes(d));
        if (preferred && domains.includes(preferred)) setDomain(preferred);
      }
    };
    void loadLinks();
    return ()=>{cancelled=true;};
  }, [open, userId]);

  if (pathname.startsWith("/settings")) return null;

  function addFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files || []);
    setInputKey((k) => k + 1);
    if (files.length + selected.length > MAX_IMAGES) {
      setErr(t.errorPhotos);
      return;
    }
    if (selected.some((file) => !EXT[file.type] || file.size > MAX_SIZE || file.size === 0)) {
      setErr(t.errorFile);
      return;
    }
    setFiles((old) => [...old, ...selected]);
    setErr("");
  }

  async function submit() {
    if ((!body.trim() && !files.length) || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setErr("");
    const supabase = createClient();
    const fingerprint = JSON.stringify([body.trim(), domain, type, visibility, goalId, teamId, files.map(f=>[f.name,f.size,f.lastModified,f.type])]);
    // A lost HTTP response is ambiguous. Reuse the same id/media on an unchanged
    // retry; never delete uploaded media after an ambiguous database response.
    let attempt = pending.current;
    if (attempt && attempt.fingerprint !== fingerprint) {
      setErr(locale==="en"?"Retry the original draft before editing it, or review My records.":"이전 저장 결과를 확인할 수 없어요. 기존 내용으로 다시 시도하거나 내 기록을 먼저 확인해 주세요.");
      submitting.current=false; setBusy(false); return;
    }
    try {
      if (!attempt) {
        const recordId = crypto.randomUUID();
        const media: {path:string;type:string}[] = [];
        try {
          for (const file of files) {
            const path = `${userId}/${recordId}/${crypto.randomUUID()}.${EXT[file.type]}`;
            // Include attempted paths even if the upload response is lost; no DB save has started yet.
            media.push({path,type:file.type});
            const result = await supabase.storage.from("record-media").upload(path,file,{cacheControl:"3600",contentType:file.type,upsert:false});
            if (result.error) throw result.error;
          }
        } catch (error) {
          if (media.length) await supabase.storage.from("record-media").remove(media.map(m=>m.path));
          throw error;
        }
        attempt = {id:recordId,media,fingerprint,ambiguous:false};
        pending.current = attempt;
      }
      const { data, error } = await supabase.rpc("prof_create_record",{
        p_id:attempt.id,p_domain:domain,p_type:type,p_body:body.trim(),
        p_visibility:visibility,p_goal_id:goalId||null,p_team_id:teamId||null,p_media:attempt.media,
      });
      if (error || data !== attempt.id) {
        // Explicit validation/authorization/constraint rejection confirms rollback on this request.
        // Unlock the draft, but retain uploads if earlier HTTP outcomes were ambiguous.
        if (mayDiscardSaveAttempt(error?.code,attempt.ambiguous)) {
          pending.current=null;
          if (attempt.media.length) { try { await supabase.storage.from("record-media").remove(attempt.media.map(m=>m.path)); } catch { /* orphan cleanup remains operator-reviewed */ } }
          setErr(locale==="en"?"The server rejected this save. Check the details or beta setup, then retry.":"서버가 저장을 거절했어요. 입력 내용 또는 베타 서버 설정을 확인한 후 다시 시도해 주세요.");
          return;
        }
        throw error || new Error("Unknown save result");
      }
      pending.current=null;
      setBody(""); setGoalId(""); setTeamId(""); setVisibility("private"); setFiles([]); setOpen(false); domainSelected.current=false;
      router.refresh();
    } catch {
      if (pending.current) pending.current.ambiguous=true;
      setErr(locale==="en"?"Save was not confirmed. Your draft is retained; retry to check the same record.":"저장 결과를 확인하지 못했어요. 초안은 유지됩니다. 다시 시도하면 같은 기록의 저장 여부를 확인합니다.");
    } finally {
      submitting.current=false; setBusy(false);
    }
  }

  return (
    <>
      <button className="fab" onClick={() => { if (!pending.current && !submitting.current) { setType("journey"); setVisibility("private"); } setOpen(true); }} aria-label={t.new}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      {open && <div className="overlay" onMouseDown={(e) => { if (e.currentTarget === e.target && !busy) setOpen(false); }}>
        <div className="sheet composer-v4 composer-media-v9">
          <div className="grab" />
          <div className="composer-mode" role="group" aria-label={locale === "en" ? "What would you like to share?" : "어떤 기록을 남길까요?"}>
            <button disabled={busy || Boolean(pending.current)} className={type === "journey" ? "active" : ""} aria-pressed={type === "journey"} onClick={() => setType("journey")}>{t.record}</button>
            <button disabled={busy || Boolean(pending.current)} className={type === "proof" ? "active" : ""} aria-pressed={type === "proof"} onClick={() => setType("proof")}>Proof</button>
          </div>
          <p className="prof-v20-composer-guidance" aria-live="polite">{type === "proof"
            ? (locale === "en" ? "Proof is what you achieved — a result, milestone or finished work." : "Proof는 완료한 결과와 성과를 남기는 기록이에요.")
            : (locale === "en" ? "Journey is what you're doing — even small steps count." : "Journey는 진행한 과정과 오늘의 작은 행동을 남기는 기록이에요.")}</p>
          <label className="field composer-body">{type === "proof" ? t.achieved : t.doing}
            <textarea rows={5} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={type === "proof" ? t.proofHint : t.journeyHint} disabled={busy || Boolean(pending.current)}/>
          </label>
          <p className="prof-v20-character-count" aria-live="off">{body.length.toLocaleString()} / 5,000</p>
          <div className="onboarding-examples" aria-label={locale === "en" ? "Writing starters" : "기록 시작 문구"}>
            {(type === "proof"
              ? (locale === "en" ? ["Today I completed...", "I shipped...", "The result was..."] : ["오늘 완성한 결과는...", "직접 만들어낸 것은...", "이번에 달성한 기록은..."])
              : (locale === "en" ? ["Today I worked on...", "The next thing I want to try is...", "One thing I learned was..."] : ["오늘 진행한 일은...", "다음으로 도전할 것은...", "오늘 새롭게 배운 것은..."])
            ).map(example=><button key={example} className="btn secondary" type="button"
              disabled={busy || Boolean(pending.current)} onClick={()=>setBody(value=>(value ? value+"\n"+example : example).slice(0,5000))}>{example}</button>)}
          </div>
          {previews.length > 0 && <div className="composer-image-previews">
            {previews.map((preview, i) => <div key={preview.url} className="composer-image-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview.url} alt={preview.name}/>
              <button type="button" onClick={() => setFiles((old) => old.filter((_, j) => i !== j))} disabled={busy || Boolean(pending.current)} aria-label={`${preview.name} 삭제`}>×</button>
            </div>)}
          </div>}
          <label className="upload-image-button">＋ {t.addPhoto} <span>{files.length}/{MAX_IMAGES}</span>
            <input key={inputKey} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={addFiles} disabled={busy || Boolean(pending.current) || files.length >= MAX_IMAGES}/>
          </label>
          <div className="composer-links">
            <label className="field compact-field">Goal <span className="optional">{t.optional}</span><select value={goalId} onChange={(e) => {
              setGoalId(e.target.value);
              const selectedGoal = goals.find(g => g.id === e.target.value);
              if (selectedGoal?.domain && domains.includes(selectedGoal.domain)) {
                setDomain(selectedGoal.domain);
                domainSelected.current = true;
              }
            }} disabled={busy || Boolean(pending.current)}><option value="">{t.noLink}</option>{goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
            <label className="field compact-field">TEAM <span className="optional">{t.optional}</span><select value={teamId} onChange={(e) => { setTeamId(e.target.value); if (!e.target.value && visibility === "team") setVisibility("private"); }} disabled={busy || Boolean(pending.current)}><option value="">{t.noLink}</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          </div>
          <label className="field compact-field">{t.visibility}<select value={visibility} onChange={(e) => setVisibility(e.target.value)} disabled={busy || Boolean(pending.current)}>
            <option value="public">{t.public}</option><option value="followers">{t.followers}</option>
            {teamId && <option value="team">{t.team}</option>}
            <option value="private">{t.private}</option>
          </select></label>
          <p className="prof-v20-visibility-help">{locale === "en" ? "Check visibility before posting. Private by default; choose public only when you want other members to see this." : "게시 전에 공개 범위를 확인하세요. 기본은 나만 보기입니다. 다른 회원에게 보여주고 싶다면 공개 범위를 직접 변경하세요."}</p>
          <label className="field compact-field">{t.domain}<select value={domain} onChange={(e) => { setDomain(e.target.value); domainSelected.current = true; }} disabled={busy || Boolean(pending.current)}>{domains.map((x) => <option key={x} value={x}>{x.toUpperCase()}</option>)}</select></label>
          {err && <div className="error notice" role="alert">{err}</div>}
          <div className="row composer-actions">
            <button className="btn secondary full" disabled={busy} onClick={() => setOpen(false)}>{messagesFor(locale).common.cancel}</button>
            <button className="btn primary full" onClick={submit} disabled={busy || (!body.trim() && !files.length)}>{busy ? t.upload : pending.current ? (locale==="en"?"Retry same record":"같은 기록 다시 시도") : messagesFor(locale).common.post}</button>
          </div>
        </div>
      </div>}
    </>
  );
}
