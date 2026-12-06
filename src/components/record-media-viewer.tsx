"use client";

import { useRef, useState } from "react";

type Picture = { path: string; url: string };
export function RecordMediaViewer({ images, variant = "feed", original = false }: {
  images: Picture[]; variant?: "feed" | "profile"; original?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const active = index === null ? null : images[index];
  function move(by: number) {
    setIndex(i => i === null ? i : (i + by + images.length) % images.length);
  }
  return <>
    <div className={`record-media record-media-${variant} count-${images.length}`}>
      {images.map(({ path, url }, i) =>
        <a href={url} target="_blank" rel="noopener noreferrer" key={path}
          aria-label={`사진 ${i + 1} 크게 보기`} className="record-media-image"
          onClick={event => {
            if (original || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
            try { dialog.current.showModal(); event.preventDefault(); setIndex(i); }
            catch { /* The original link remains a fallback. */ }
          }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={`기록 사진 ${i + 1}`} loading="lazy" decoding="async"/>
        </a>)}
    </div>
    {!original && <dialog ref={dialog} className="prof-media-dialog" aria-label="기록 사진 크게 보기"
      onClose={() => setIndex(null)}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      onKeyDown={event => {
        if (images.length < 2) return;
        if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
        if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
      }}>
      <div className="prof-media-content">
        <div className="prof-media-top">
          <span aria-live="polite">{index === null ? "" : `${index + 1} / ${images.length}`}</span>
          <button type="button" className="icon-btn" aria-label="사진 닫기" onClick={() => dialog.current?.close()}>×</button>
        </div>
        {active && <img src={active.url} alt={`기록 사진 ${(index ?? 0) + 1}`} />}
        {images.length > 1 && <div className="prof-media-pager">
          <button type="button" className="icon-btn" aria-label="이전 사진" onClick={() => move(-1)}>‹</button>
          <button type="button" className="icon-btn" aria-label="다음 사진" onClick={() => move(1)}>›</button>
        </div>}
      </div>
    </dialog>}
  </>;
}
