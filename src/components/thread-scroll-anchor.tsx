"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
export function ThreadScrollAnchor({lastId,ownLast=false,locale="ko"}:{lastId:string;ownLast?:boolean;locale?:Locale}) {
  const previous=useRef<string|null>(null);
  const nearEnd=useRef(true);
  const [unread,setUnread]=useState(false);
  const bottom=()=>Math.max(0,document.documentElement.scrollHeight-window.innerHeight-window.scrollY)<150;
  const go=()=>{window.scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"});setUnread(false);};
  useEffect(()=>{
    const onScroll=()=>{nearEnd.current=bottom();if(nearEnd.current)setUnread(false);};
    window.addEventListener("scroll",onScroll,{passive:true});
    return()=>window.removeEventListener("scroll",onScroll);
  },[]);
  useLayoutEffect(()=>{
    if(previous.current===lastId)return;
    const shouldScroll=previous.current===null||nearEnd.current||ownLast;
    previous.current=lastId;
    if(!shouldScroll){setUnread(true);return;}
    go();
  },[lastId,ownLast]);
  return unread?<button type="button" className="thread-new-message" onClick={go}>{locale==="en"?"New messages ↓":"새 메시지 보기 ↓"}</button>:null;
}
