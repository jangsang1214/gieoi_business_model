"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";

export function RecordText({body, locale = "ko"}:{body:string;locale?:Locale}) {
  const id=useId();
  const ref=useRef<HTMLParagraphElement>(null);
  const [expanded,setExpanded]=useState(false);
  const [overflow,setOverflow]=useState(false);
  useEffect(()=>{
    const el=ref.current;
    if(!el||expanded)return;
    const measure=()=>setOverflow(el.scrollHeight>el.clientHeight+2);
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    return()=>observer.disconnect();
  },[body,expanded]);
  return <><p id={id} ref={ref} className={expanded?"record-text-expanded":"record-text-clamped"}>{body}</p>{(overflow||expanded)&&<button type="button" className="record-text-toggle" aria-expanded={expanded} aria-controls={id} onClick={()=>setExpanded(v=>!v)}>{expanded?(locale==="en"?"Show less":"접기"):(locale==="en"?"Read more":"더 보기")}</button>}</>;
}
