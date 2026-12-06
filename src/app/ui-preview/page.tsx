"use client";

import { useState, type FormEvent, type ReactNode } from "react";

type Screen = "home" | "explore" | "record" | "messages" | "profile";
type Item = { name:string; category:string; title:string; body:string; kind:"Journey"|"Proof" };
const initial:Item[] = [
  {name:"김서윤",category:"CREATE",kind:"Proof",title:"첫 번째 브랜드 프로젝트를 완성했어요.",body:"콘셉트 기획부터 디자인까지. 이번에는 팀과 함께 하나의 결과물을 만들었어요."},
  {name:"박도현",category:"WORKOUT",kind:"Journey",title:"한 걸음 더",body:"오늘도 꾸준히. 기록하면서 지난주보다 정확하게 움직이는 방법을 배웠습니다."}
];
const nav: {id:Screen; label:string}[] = [{id:"home",label:"홈"},{id:"explore",label:"탐색"},{id:"record",label:"기록"},{id:"messages",label:"메시지"},{id:"profile",label:"프로필"}];
function Icon({name}:{name:Screen|"bell"|"arrow"|"plus"|"back"|"close"|"heart"|"send"|"search"}) {
  const paths: Record<string,ReactNode> = {
    home:<path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/>,
    explore:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
    search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
    record:<path d="M12 5v14M5 12h14"/>, plus:<path d="M12 5v14M5 12h14"/>,
    messages:<path d="M4 5h16v11H9l-5 4z"/>,
    profile:<><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.4-4 3-6 7-6s6.6 2 7 6"/></>,
    bell:<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M10 21h4"/>,
    arrow:<path d="M6 18 18 6M8 6h10v10"/>,back:<path d="m14 5-7 7 7 7"/>,close:<path d="m6 6 12 12M18 6 6 18"/>,
    heart:<path d="M12 20 4.5 12.5C-1 6.5 7 1 12 7c5-6 13-0.5 7.5 5.5Z"/>,
    send:<path d="m3 4 18 8-18 8 4-8-4-8ZM7 12h14"/>
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
function Avatar({name,variant=0}:{name:string;variant?:number}) {
  return <span className={"demo-avatar demo-avatar-"+variant} aria-hidden="true">{name.slice(0,1)}</span>;
}
export default function DesignPreview() {
  const [screen,setScreen]=useState<Screen>("home");
  const [records,setRecords]=useState(initial);
  const [draft,setDraft]=useState("");
  const [kind,setKind]=useState<Item["kind"]>("Journey");
  const [filter,setFilter]=useState("사람");
  const [query,setQuery]=useState("");
  const [profileTab,setProfileTab]=useState("Goal");
  const [likes,setLikes]=useState<string[]>([]);
  const [thread,setThread]=useState<string|null>(null);
  const [message,setMessage]=useState("");
  const [sent,setSent]=useState<{name:string;body:string}[]>([]);
  const [notice,setNotice]=useState("");
  function go(next:Screen){setScreen(next);setThread(null);setNotice("");}
  function publish(e:FormEvent){e.preventDefault();if(!draft.trim())return;setRecords(items=>[{name:"나",category:"BUSINESS",kind,title:draft.trim().slice(0,45),body:draft.trim()},...items]);setDraft("");setScreen("home");setNotice("예시 기록이 추가됐어요. 실제 서비스에는 저장되지 않아요.");}
  const findRows=filter==="사람"?[["김서윤","브랜드 디자인 · CREATE","최근 Proof 3개"],["박도현","운동과 성장 · WORKOUT","최근 Journey 5개"],["정민준","프로덕트 개발 · BUSINESS","현재 Goal: MVP 출시"]]:filter==="TEAM"?[["Studio 03","콘텐츠 제작 팀","디자이너 모집"],["Build Club","사이드 프로젝트","개발자 모집"]]:[["캠퍼스 프로젝트","프로젝트 · BUSINESS","협업 기회"],["브랜드 리서치","연구 · CREATE","참여자 모집"]];
  const shown=findRows.filter(row=>row.join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="prof-ui-review">
    <aside className="prof-ui-review-copy">
      <span className="demo-overline">PROF. / DESIGN STUDY 21</span>
      <h1>쌓아가는 삶.<br/>함께할 사람.</h1>
      <p>모바일 제품을 위한 새로운 디자인 후보. 아래 메뉴를 누르고 기록과 메시지를 직접 조작해 보세요.</p>
      <div className="demo-review-tokens"><span/><span/><span/><span/></div>
      <p className="demo-muted">실제 계정이나 데이터베이스와 연결되지 않은 디자인 검토 화면입니다. 새로고침하면 예시 데이터로 돌아갑니다.</p>
    </aside>
    <main className="prof-ui-demo" aria-label="Prof. 모바일 디자인 미리보기">
      <div className="demo-status"><span>DESIGN PREVIEW</span><span>예시 데이터 · 저장 안 됨</span></div>
      <header className="demo-top"><span className="demo-logo">Prof.</span><span className="demo-top-label">BUILD YOUR STORY.</span></header>
      <div className="demo-scroll" key={screen}>
        {notice && <p className="demo-notice" role="status">{notice}</p>}
        {screen==="home"&&<>
          <section className="demo-hero">
            <div className="demo-kicker"><span>MY TRAJECTORY</span><span>12 / 07</span></div>
            <h2>오늘도,<br/>한 걸음 앞으로.</h2>
            <p>기록을 남기고 함께할 사람을 발견하세요.</p>
            <div className="demo-goal"><span>진행 중인 목표</span><strong>나의 첫 프로젝트 출시</strong><div className="demo-track"><i/></div><small>4개의 과정이 쌓였어요</small></div>
            <button className="demo-primary" onClick={()=>go("record")}>오늘의 기록 남기기 <Icon name="arrow"/></button>
          </section>
          <div className="demo-shortcuts">{["사람","TEAM","기회"].map(x=><button key={x} onClick={()=>{setFilter(x);go("explore")}}>{x}<Icon name="arrow"/></button>)}</div>
          <div className="demo-section-title"><h2>지금 쌓아가는 것</h2><button onClick={()=>go("explore")}>더 발견하기 <Icon name="arrow"/></button></div>
          {records.map((r,i)=><article key={i+"-"+r.title} className="demo-post"><div className="demo-post-head"><Avatar name={r.name} variant={i%3}/><div><strong>{r.name}</strong><small>{r.category} · {r.kind}</small></div><span className="demo-pill">{r.kind}</span></div><h3>{r.title}</h3><p>{r.body}</p>
          {r.kind==="Proof"&&<div className="demo-proof-visual"><span>PROOF / 01</span><strong>Make.<br/>Build.<br/>Become.</strong><span>CREATIVE PROJECT</span></div>}
          <div className="demo-post-actions"><button aria-pressed={likes.includes(r.title)} onClick={()=>setLikes(old=>old.includes(r.title)?old.filter(x=>x!==r.title):[...old,r.title])}><Icon name="heart"/>{likes.includes(r.title)?"좋아요 1":"좋아요"}</button><button onClick={()=>{go("messages");setThread(r.name)}}><Icon name="messages"/>연결하기</button></div></article>)}
        </>}
        {screen==="explore"&&<>
          <div className="demo-page-heading"><span className="demo-overline">DISCOVER</span><h2>새로운 연결</h2><p>관심과 방향이 맞는 사람, 팀, 기회.</p></div>
          <label className="demo-search"><Icon name="search"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="사람, 팀, 프로젝트 검색" aria-label="예시 항목 검색"/></label>
          <div className="demo-tabs">{["사람","TEAM","기회"].map(x=><button aria-pressed={filter===x} key={x} onClick={()=>setFilter(x)}>{x}</button>)}</div>
          <div className="demo-section-title"><h2>{filter==="사람"?"당신의 방향과 닮은 사람":filter==="TEAM"?"함께할 TEAM":"다음 기회"}</h2></div>
          {shown.length?shown.map(([name,description,detail],i)=><article className="demo-person" key={name}><Avatar name={name} variant={i}/><div><strong>{name}</strong><p>{description}</p><small>{detail}</small></div><button onClick={()=>{go("messages");setThread(name)}} aria-label={name+" 예시 메시지"}><Icon name="arrow"/></button></article>):<p className="demo-muted">검색 결과가 없어요.</p>}
          <div className="demo-callout"><strong>기록이 연결의 이유가 됩니다.</strong><p>실제 활동을 보고 함께할 사람을 찾아보세요.</p></div>
        </>}
        {screen==="record"&&<form className="demo-record" onSubmit={publish}>
          <div className="demo-page-heading"><span className="demo-overline">NEW ENTRY</span><h2>새 기록</h2><p>거창하지 않아도 괜찮아요.</p></div>
          <div className="demo-tabs">{(["Journey","Proof"] as const).map(x=><button type="button" key={x} aria-pressed={kind===x} onClick={()=>setKind(x)}>{x==="Journey"?"과정 · Journey":"성과 · Proof"}</button>)}</div>
          <label>{kind==="Journey"?"오늘 무엇을 했나요?":"어떤 결과를 만들었나요?"}<textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder="지금 쌓아가는 것을 남겨보세요." rows={6} maxLength={5000}/></label>
          <div className="demo-count">{draft.length} / 5,000</div>
          <div className="demo-field"><span>연결할 Goal</span><strong>나의 첫 프로젝트 출시</strong></div>
          <div className="demo-field"><span>공개 범위</span><strong>전체 공개 · 예시</strong></div>
          <button className="demo-primary" type="submit" disabled={!draft.trim()}>예시 기록 게시 <Icon name="arrow"/></button>
          <p className="demo-muted">이 화면에서 작성한 기록은 실제로 전송되지 않습니다.</p>
        </form>}
        {screen==="messages"&&(!thread?<><div className="demo-page-heading"><span className="demo-overline">CONNECTIONS</span><h2>메시지</h2><p>함께 만들어갈 이야기를 시작하세요.</p></div>
          {["김서윤","박도현","Studio 03"].map((name,i)=><button className="demo-conversation" key={name} onClick={()=>setThread(name)}><Avatar name={name} variant={i}/><div><strong>{name}</strong><small>{sent.filter(x=>x.name===name).at(-1)?.body||["프로젝트에 관심이 있어요!","좋은 기록이네요.","우리 팀에 대해 소개할게요."][i]}</small></div><Icon name="arrow"/></button>)}</>:<>
          <button className="demo-back" onClick={()=>setThread(null)}><Icon name="back"/> 메시지</button><div className="demo-thread-head"><Avatar name={thread}/><h2>{thread}</h2></div>
          <div className="demo-bubble">안녕하세요! 기록을 보고 연락드렸어요.</div><div className="demo-bubble own">안녕하세요, 반가워요!</div>
          {sent.filter(x=>x.name===thread).map((x,i)=><div className="demo-bubble own" key={i}>{x.body}</div>)}
          <form className="demo-message-form" onSubmit={e=>{e.preventDefault();if(message.trim()){setSent(old=>[...old,{name:thread,body:message.trim()}]);setMessage("")}}}><input value={message} onChange={e=>setMessage(e.target.value)} placeholder="예시 메시지 작성" aria-label="예시 메시지"/><button type="submit" aria-label="예시 메시지 추가" disabled={!message.trim()}><Icon name="send"/></button></form>
        </>)}
        {screen==="profile"&&<>
          <div className="demo-page-heading"><span className="demo-overline">YOUR TRAJECTORY</span><h2>나의 프로필</h2></div>
          <div className="demo-profile"><Avatar name="나" variant={2}/><div><h2>Prof. Builder</h2><p>@builder · BUSINESS</p><small>하루씩, 나의 것을 만들어 갑니다.</small></div></div>
          <div className="demo-metrics">{[["1","Goal"],[String(4+records.filter(x=>x.name==="나").length),"Journey"],["2","Proof"],["1","TEAM"]].map(([n,l])=><div key={l}><strong>{n}</strong><span>{l}</span></div>)}</div>
          <div className="demo-tabs">{["Goal","Journey","Proof","TEAM"].map(x=><button aria-pressed={profileTab===x} key={x} onClick={()=>setProfileTab(x)}>{x}</button>)}</div>
          <div className="demo-callout"><span className="demo-overline">{profileTab.toUpperCase()}</span><h3>{profileTab==="Goal"?"나의 첫 프로젝트 출시":profileTab==="Journey"?"매일 쌓아가는 과정":profileTab==="Proof"?"결과로 증명한 것":"함께 만들어가는 팀"}</h3><p>{profileTab==="Goal"?"오늘의 행동을 목표와 연결해 보세요.":"이 영역에 해당 기록이 표시됩니다."}</p><button className="demo-primary" onClick={()=>go(profileTab==="TEAM"?"explore":"record")}>{profileTab==="TEAM"?"팀 탐색하기":"새 기록 남기기"} <Icon name="arrow"/></button></div>
        </>}
      </div>
      <nav className="demo-nav" aria-label="미리보기 메뉴">{nav.map(item=><button key={item.id} aria-current={screen===item.id?"page":undefined} onClick={()=>go(item.id)} className={item.id==="record"?"demo-record-nav":""}><span><Icon name={item.id}/></span>{item.label}</button>)}</nav>
    </main>
  </div>;
}
