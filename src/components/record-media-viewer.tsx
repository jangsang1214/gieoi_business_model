"use client";

import { useRef, useState } from "react";

type Picture = { path: string; url: string };
export function RecordMediaViewer({ images, variant = "feed", original = false, swipe = false }: {
  images: Picture[]; variant?: "feed" | "profile"; original?: boolean; swipe?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<{x:number;y:number}|null>(null);
  const [slide, setSlide] = useState(0);
  const carousel = swipe && !original && variant === "feed" && images.length > 1;
  function showSlide(i:number) {
    const target = strip.current;
    if (!target) return;
    target.scrollTo({left:i*target.clientWidth,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  }
  const [index, setIndex] = useState<number | null>(null);
  const active = index === null ? null : images[index];
  function move(by: number) {
    setIndex(i => i === null ? i : (i + by + images.length) % images.length);
  }
  return <>
    <div className={`record-media record-media-${variant} count-${images.length}${carousel?" record-media-carousel":""}`}>
      <div className={carousel?"record-media-strip":"record-media-grid-contents"} ref={strip} onScroll={carousel?event=>{const el=event.currentTarget;if(el.clientWidth)setSlide(Math.min(images.length-1,Math.max(0,Math.round(el.scrollLeft/el.clientWidth))));}:undefined}>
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
      {carousel && <><span className="record-media-count" aria-hidden="true">{slide+1}/{images.length}</span><div className="record-media-dots" aria-label="기록 사진 선택">{images.map((_,i)=><button type="button" key={i} aria-label={`사진 ${i+1} 보기`} aria-current={slide===i?"true":undefined} onClick={()=>showSlide(i)}><span/></button>)}</div></>}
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
        {active && <img src={active.url} alt={`기록 사진 ${(index ?? 0) + 1}`} onTouchStart={event=>{const p=event.touches[0];touch.current=event.touches.length===1?{x:p.clientX,y:p.clientY}:null;}} onTouchCancel={()=>{touch.current=null;}} onTouchEnd={event=>{const start=touch.current;touch.current=null;if(!start||images.length<2)return;const p=event.changedTouches[0];const dx=p.clientX-start.x,dy=p.clientY-start.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)move(dx<0?1:-1);}}/>}
        {images.length > 1 && <div className="prof-media-pager">
          <button type="button" className="icon-btn" aria-label="이전 사진" onClick={() => move(-1)}>‹</button>
          <button type="button" className="icon-btn" aria-label="다음 사진" onClick={() => move(1)}>›</button>
        </div>}
      </div>
    </dialog>}
  </>;
}
