"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { messagesFor, type Locale } from "@/lib/i18n";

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
  const [visibility, setVisibility] = useState("public");
  const [goals, setGoals] = useState<LinkOption[]>([]);
  const [teams, setTeams] = useState<LinkOption[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<Preview[]>([]);
  const [inputKey, setInputKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [incompleteProofRecordId, setIncompleteProofRecordId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);
  const domainSelected = useRef(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const openComposer = (event: Event) => {
      if (submitting.current) return;
      const detail = (event as CustomEvent<{ type?: string; goalId?: string; teamId?: string }>).detail;
      setType(detail?.type && types.includes(detail.type) ? detail.type : "journey");
      setGoalId(detail?.goalId || "");
      setTeamId(detail?.teamId || "");
      if (!detail?.teamId) setVisibility(value => value === "team" ? "public" : value);
      setIncompleteProofRecordId(null);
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
    if (!open) return;
    const loadLinks = async () => {
      const supabase = createClient();
      const [{ data: goalRows }, { data: memberships }, { data: profile }] = await Promise.all([
        supabase.from("goals").select("id,title,domain").eq("owner_id", userId).eq("status", "active").order("created_at", { ascending: false }),
        supabase.from("team_members").select("team_id,teams(id,name)").eq("user_id", userId).eq("status", "active"),
        supabase.from("profiles").select("primary_domains").eq("id", userId).maybeSingle(),
      ]);
      setGoals(goalRows || []);
      setTeams((memberships || []).map((m: any) => m.teams).filter(Boolean));
      // Default new records to the user's interests instead of BUSINESS.
      if (!domainSelected.current) {
        const selectedGoal = (goalRows || []).find(g => g.id === goalId);
        const preferred = selectedGoal?.domain || profile?.primary_domains?.find((d: string) => domains.includes(d));
        if (preferred && domains.includes(preferred)) setDomain(preferred);
      }
    };
    void loadLinks();
  }, [open, userId]);

  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      returnFocus.current?.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting.current) {
        event.preventDefault();
        setOpen(false);
      }
      if (event.key !== "Tab") return;
      const focusables = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]'
      ) ?? []).filter(element => element.getClientRects().length > 0);
      if (!focusables.length) { event.preventDefault(); dialogRef.current?.focus(); return; }
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (!focusables.includes(document.activeElement as HTMLElement) || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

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
    if ((!body.trim() && !files.length) || submitting.current || incompleteProofRecordId) return;
    submitting.current = true;
    setBusy(true);
    setErr("");
    const supabase = createClient();
    const recordId = crypto.randomUUID();
    const uploaded: string[] = [];
    let recordInserted = false;

    try {
      const media: { path: string; type: string }[] = [];
      for (const file of files) {
        const path = `${userId}/${recordId}/${crypto.randomUUID()}.${EXT[file.type]}`;
        const { error: uploadError } = await supabase.storage.from("record-media").upload(path, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });
        if (uploadError) throw uploadError;
        uploaded.push(path);
        media.push({ path, type: file.type });
      }

      const { error: recordError } = await supabase.from("records").insert({
        id: recordId, author_id: userId, domain, type,
        body: body.trim(), visibility,
        goal_id: goalId || null, team_id: teamId || null, media,
      });
      if (recordError) throw recordError;
      recordInserted = true;

      if (type === "proof") {
        const { data: proof, error: proofError } = await supabase.from("proofs").insert({
          owner_id: userId, domain,
          title: body.trim().slice(0, 80) || t.newProof,
          description: body.trim(), record_id: recordId,
          goal_id: goalId || null, team_id: teamId || null,
          visibility,
        }).select("id").single();
        if (proofError || !proof) throw proofError || new Error("Proof 저장에 실패했습니다.");
        const { error: provenanceError } = await supabase.from("proof_provenance").insert({ proof_id: proof.id, kind: "self" });
        if (provenanceError) {
          // Proof itself is saved; provenance is optional, so do not duplicate it on retry.
          console.warn("Proof provenance unavailable:", provenanceError.message);
        }
      }

      setBody("");
      setGoalId("");
      setTeamId("");
      setVisibility("public");
      setFiles([]);
      setOpen(false);
      router.refresh();
    } catch {
      if (recordInserted) {
        // A PROOF-type record without a Proof is misleading. Attempt a
        // compensating rollback and keep the user's draft for retry.
        try {
          const { data: removed, error: deleteError } = await supabase.from("records")
            .delete().eq("id", recordId).eq("author_id", userId)
            .select("id").maybeSingle();
          if (deleteError || !removed) throw new Error("rollback-failed");
          if (uploaded.length) await supabase.storage.from("record-media").remove(uploaded);
          setErr(locale === "en"
            ? "Proof could not be saved. Your draft is still here; please retry."
            : "Proof를 저장하지 못했어요. 작성한 내용은 유지됐으니 다시 시도해 주세요.");
        } catch {
          // Do not falsely claim failure when the Record was already published.
          setIncompleteProofRecordId(recordId);
          setFiles([]);
          setBody("");
          setErr(locale === "en"
            ? "The record was published but its Proof is incomplete. Review it before trying again."
            : "기록은 게시됐지만 Proof 연결에 실패했어요. 다시 게시하기 전에 기존 기록을 확인해 주세요.");
          router.refresh();
        }
      } else {
        if (uploaded.length) {
          try { await supabase.storage.from("record-media").remove(uploaded); }
          catch { /* Manual cleanup can handle orphaned uploads if needed. */ }
        }
        setErr(t.errorPost);
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={`fab${pathname.startsWith("/settings") ? " prof-fab-hidden" : ""}`} onClick={() => { setType("journey"); setIncompleteProofRecordId(null); setOpen(true); }} aria-label={t.new}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      {open && <div className="overlay" onMouseDown={(e) => { if (e.currentTarget === e.target && !busy) setOpen(false); }}>
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="prof-compose-title" className="sheet composer-v4 composer-media-v9">
          <div className="prof-compose-head">
            <button type="button" className="prof-compose-close" aria-label={messagesFor(locale).common.cancel} disabled={busy} onClick={() => setOpen(false)}><span aria-hidden="true">×</span></button>
            <h2 id="prof-compose-title">{locale === "en" ? "New record" : "새 기록"}</h2>
            <button type="button" className="btn primary prof-compose-publish" onClick={submit} disabled={busy || Boolean(incompleteProofRecordId) || (!body.trim() && !files.length)}>{busy ? t.upload : messagesFor(locale).common.post}</button>
          </div>
          <div className="composer-mode" role="group" aria-label={locale === "en" ? "What would you like to share?" : "어떤 기록을 남길까요?"}>
            <button disabled={busy} className={type === "journey" ? "active" : ""} aria-pressed={type === "journey"} onClick={() => setType("journey")}>{t.record}</button>
            <button disabled={busy} className={type === "proof" ? "active" : ""} aria-pressed={type === "proof"} onClick={() => setType("proof")}>Proof</button>
          </div>
          <p className="prof-v20-composer-guidance" aria-live="polite">{type === "proof"
            ? (locale === "en" ? "Proof is what you achieved — a result, milestone or finished work." : "Proof는 완료한 결과와 성과를 남기는 기록이에요.")
            : (locale === "en" ? "Journey is what you're doing — even small steps count." : "Journey는 진행한 과정과 오늘의 작은 행동을 남기는 기록이에요.")}</p>
          <label className="field composer-body">{type === "proof" ? t.achieved : t.doing}
            <textarea rows={5} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={type === "proof" ? t.proofHint : t.journeyHint} disabled={busy}/>
          </label>
          <p className="prof-v20-character-count" aria-live="off">{body.length.toLocaleString()} / 5,000</p>
          <div className="onboarding-examples" aria-label={locale === "en" ? "Writing starters" : "기록 시작 문구"}>
            {(type === "proof"
              ? (locale === "en" ? ["Today I completed...", "I shipped...", "The result was..."] : ["오늘 완성한 결과는...", "직접 만들어낸 것은...", "이번에 달성한 기록은..."])
              : (locale === "en" ? ["Today I worked on...", "The next thing I want to try is...", "One thing I learned was..."] : ["오늘 진행한 일은...", "다음으로 도전할 것은...", "오늘 새롭게 배운 것은..."])
            ).map(example=><button key={example} className="btn secondary" type="button"
              disabled={busy} onClick={()=>setBody(value=>value ? value+"\n"+example : example)}>{example}</button>)}
          </div>
          {previews.length > 0 && <div className="composer-image-previews">
            {previews.map((preview, i) => <div key={preview.url} className="composer-image-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview.url} alt={preview.name}/>
              <button type="button" onClick={() => setFiles((old) => old.filter((_, j) => i !== j))} disabled={busy} aria-label={`${preview.name} 삭제`}>×</button>
            </div>)}
          </div>}
          <label className="upload-image-button">＋ {t.addPhoto} <span>{files.length}/{MAX_IMAGES}</span>
            <input key={inputKey} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={addFiles} disabled={busy || files.length >= MAX_IMAGES}/>
          </label>
          <div className="composer-links">
            <label className="field compact-field">Goal <span className="optional">{t.optional}</span><select value={goalId} onChange={(e) => {
              setGoalId(e.target.value);
              const selectedGoal = goals.find(g => g.id === e.target.value);
              if (selectedGoal?.domain && domains.includes(selectedGoal.domain)) {
                setDomain(selectedGoal.domain);
                domainSelected.current = true;
              }
            }} disabled={busy}><option value="">{t.noLink}</option>{goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
            <label className="field compact-field">TEAM <span className="optional">{t.optional}</span><select value={teamId} onChange={(e) => { setTeamId(e.target.value); if (!e.target.value && visibility === "team") setVisibility("public"); }} disabled={busy}><option value="">{t.noLink}</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          </div>
          <label className="field compact-field">{t.visibility}<select value={visibility} onChange={(e) => setVisibility(e.target.value)} disabled={busy}>
            <option value="public">{t.public}</option><option value="followers">{t.followers}</option>
            {teamId && <option value="team">{t.team}</option>}
            <option value="private">{t.private}</option>
          </select></label>
          <p className="prof-v20-visibility-help">{locale === "en" ? "Check visibility before posting. Public updates can be viewed by other members." : "게시 전에 공개 범위를 확인하세요. 전체 공개 기록은 다른 사용자에게 보일 수 있어요."}</p>
          <label className="field compact-field">{t.domain}<select value={domain} onChange={(e) => { setDomain(e.target.value); domainSelected.current = true; }} disabled={busy}>{domains.map((x) => <option key={x} value={x}>{x.toUpperCase()}</option>)}</select></label>
          {err && <div className="error notice" role="alert">{err}</div>}
          {incompleteProofRecordId && <Link href={`/record/${incompleteProofRecordId}`} className="inline-action">
            {locale === "en" ? "Review the published record" : "게시된 기록 확인"} →
          </Link>}
          <div className="row composer-actions prof-compose-bottom-actions">
            <button className="btn secondary full" disabled={busy} onClick={() => setOpen(false)}>{messagesFor(locale).common.cancel}</button>
            <button type="button" className="btn primary full" onClick={submit} disabled={busy || Boolean(incompleteProofRecordId) || (!body.trim() && !files.length)}>{busy ? t.upload : messagesFor(locale).common.post}</button>
          </div>
        </div>
      </div>}
    </>
  );
}
