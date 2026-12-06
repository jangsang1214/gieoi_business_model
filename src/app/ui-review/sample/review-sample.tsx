"use client";

import { useEffect,useLayoutEffect,useRef,useState,type MouseEvent,type ReactNode } from "react";
import { HomeMomentum } from "@/components/home-momentum";
import { FeedPrompt } from "@/components/feed-prompt";
import { NavIcon } from "@/components/bottom-nav";
import { ProfileAvatar } from "@/components/profile-avatar";
import { ProfileTabs } from "@/components/profile-tabs";
import { RecordActionIcon } from "@/components/record-social-actions";
import { RecordText } from "@/components/record-text";
import { ThreadScrollAnchor } from "@/components/thread-scroll-anchor";
import { RecordMediaViewer } from "@/components/record-media-viewer";
import { selectReviewProfilePosts } from "./profile-data";
import { messagesFor,type Locale } from "@/lib/i18n";

type SamplePost={id:number;authorId:string;name:string;handle:string;domain:string;kind:"Journey"|"Proof";body:string;goal:string;images?:string[]};
const ownId="review-self";
const initialPosts:SamplePost[]=[
  {id:1,authorId:"review-yoon",name:"서윤",handle:"studio.yoon",domain:"CREATE",kind:"Proof",body:"브랜드 프로젝트의 첫 번째 결과물.\n구상했던 것을 실제 형태로 만들어봤어요.",goal:"첫 브랜드 프로젝트 완성",images:["/ui-review-art-1.svg","/ui-review-art-2.svg"]},
  {id:2,authorId:"review-dohyun",name:"도현",handle:"dohyun.builds",domain:"BUSINESS",kind:"Journey",body:"사용자 인터뷰 4번째. 답을 정하기 전에 문제를 더 잘 이해하는 중입니다.\n오늘은 사용자가 처음 서비스를 이용할 때 어디에서 어려움을 느끼는지 구체적으로 물어봤어요.\n다음 인터뷰에서는 이 가설을 바탕으로 작은 프로토타입을 보여주고 다시 의견을 들으려고 합니다.",goal:"나의 첫 제품 출시"},
  {id:3,authorId:"review-jiwoo",name:"지우",handle:"jiwoo.study",domain:"STUDY",kind:"Journey",body:"오전의 집중 두 시간. 지난주보다 조금 더 꾸준해졌어요.",goal:"나만의 학습 루틴 만들기"},
  {id:4,authorId:ownId,name:"나",handle:"builder",domain:"BUSINESS",kind:"Journey",body:"프로젝트 출시를 위한 첫 사용자 인터뷰를 정리했어요. 내일은 주요 개선점을 반영할 계획입니다.",goal:"나의 첫 프로젝트 출시"},
  {id:5,authorId:ownId,name:"나",handle:"builder",domain:"CREATE",kind:"Proof",body:"사용자 테스트용 첫 프로토타입을 완성했습니다.",goal:"나의 첫 프로젝트 출시"}
];
const menu=[["/","home","home"],["/explore","explore","search"],["/team","team","team"],["/messages","messages","message"],["/profile","profile","profile"]] as const;
const people=[{name:"서윤",copy:"브랜드 디자인 · CREATE"},{name:"도현",copy:"제품 개발 · BUSINESS"},{name:"지우",copy:"학습과 성장 · STUDY"}];

export function ReviewSample({polished}:{polished:boolean}){
  const [screen,setScreen]=useState("/");
  const [locale,setLocale]=useState<Locale>("ko");
  const [feed,setFeed]=useState("all");
  const [posts,setPosts]=useState(initialPosts);
  const [liked,setLiked]=useState<number[]>([]);
  const [notice,setNotice]=useState("");
  const [composer,setComposer]=useState<"Journey"|"Proof"|null>(null);
  const [body,setBody]=useState("");
  const [chat,setChat]=useState("");
  const [draft,setDraft]=useState("");
  const [sent,setSent]=useState<string[]>([]);
  const [kind,setKind]=useState("기록");
  const [search,setSearch]=useState("");
  const [record,setRecord]=useState<SamplePost|null>(null);
  const t=messagesFor(locale);
  const positions=useRef(new Map<string,number>());
  const pending=useRef<number|null>(null);
  useLayoutEffect(()=>{if(pending.current===null)return;const y=pending.current;pending.current=null;const frame=requestAnimationFrame(()=>window.scrollTo({top:y,behavior:"instant"}));return()=>cancelAnimationFrame(frame);},[screen,chat,record]);
  function go(path:string,tab=false){
    if(polished&&tab){
      if(path===screen&&!chat&&!record){positions.current.set(path,0);window.scrollTo(0,0);return;}
      if(!chat&&!record&&menu.some(([root])=>root===screen))positions.current.set(screen,window.scrollY);
      pending.current=positions.current.get(path)??0;
    }else{pending.current=null;window.scrollTo(0,0);}
    setScreen(path);setChat("");setRecord(null);setNotice("");
  }
  function open(type:"Journey"|"Proof"="Journey"){setComposer(type)}
  useEffect(()=>{
    const handler=(event:Event)=>setComposer((event as CustomEvent<{type?:string}>).detail?.type==="proof"?"Proof":"Journey");
    window.addEventListener("gieoi:compose",handler);return()=>window.removeEventListener("gieoi:compose",handler);
  },[]);
  useEffect(()=>{
    if(!composer)return;
    const old=document.body.style.overflow;document.body.style.overflow="hidden";
    const f=(e:KeyboardEvent)=>{if(e.key==="Escape")setComposer(null);};
    document.addEventListener("keydown",f);
    return()=>{document.body.style.overflow=old;document.removeEventListener("keydown",f)};
  },[composer]);
  function anchor(event:MouseEvent<HTMLDivElement>){
    const target=event.target as HTMLElement;
    const link=target.closest("a[href]");if(!link)return;
    const href=link.getAttribute("href")||"";
    if(!href.startsWith("/")||href.startsWith("/ui-review-art-"))return;
    event.preventDefault();const path=href.split("?")[0];
    if(path==="/"&&href.includes("feed=following")){setFeed("following");go("/");return;}
    if(path==="/"&&href.includes("domain=")){setFeed(href.split("domain=")[1]);go("/");return;}
    if(href.includes("kind=person"))setKind("사람");
    go(path.startsWith("/profile")?"/profile":path,Boolean(link.closest(".bottom-nav")));
  }
  function actions(p:SamplePost){return <div className="record-social-actions"><div className="record-social-row">
    <button type="button" aria-label={liked.includes(p.id)?"좋아요 취소":"좋아요"} aria-pressed={liked.includes(p.id)} onClick={()=>setLiked(old=>old.includes(p.id)?old.filter(x=>x!==p.id):[...old,p.id])}>
      <span aria-hidden="true">{polished?<RecordActionIcon name="like" filled={liked.includes(p.id)}/>:liked.includes(p.id)?"♥":"♡"}</span><span>{(p.id===1?24:7)+(liked.includes(p.id)?1:0)}</span>
    </button><button onClick={()=>{setRecord(p);setChat("");setScreen("/record");window.scrollTo(0,0)}}><span aria-hidden="true">{polished?<RecordActionIcon name="comment"/>:"◌"}</span><span>댓글</span></button>
    <button onClick={()=>setNotice("예시 화면에서는 외부로 공유되지 않습니다.")}><span aria-hidden="true">{polished?<RecordActionIcon name="share"/>:"↗"}</span><span>공유</span></button>
  </div></div>}
  function post(p:SamplePost){return <article key={p.id} className="post social-post"><div className="post-head">
    <a href="/profile" className="avatar-link"><ProfileAvatar name={p.name}/></a>
    <div className="grow"><div className="post-user-line"><a href="/profile"><b>{p.name}</b></a><span>@{p.handle}</span></div><div className="meta">2026. 12. 07.</div></div>
    <div className="type-tag">{p.domain}{(polished||p.kind==="Proof")&&<span>{p.kind.toUpperCase()}</span>}</div></div>
    <div className="post-copy">{polished?<RecordText body={p.body} locale={locale}/>:<p>{p.body}</p>}{p.images&&<RecordMediaViewer original={!polished} swipe={polished} images={p.images.map(url=>({path:url,url}))}/>}
    {actions(p)}<div className="linked"><span className="chip">Goal · {p.goal}</span></div></div></article>}
  function localLink(path:string,label:ReactNode,cls?:string){return <a href={path} className={cls}>{label}</a>}
  const home=<><HomeMomentum locale={locale} progress={{hasDomain:true,hasGoal:true,hasRecord:true,hasFollowing:true}} currentGoalTitle="나의 첫 프로젝트 출시" review original={!polished}/>
    <div className="prof-v20-create-section"><div className="prof-v20-section-heading"><div><span>JOURNEY / PROOF</span><h2>오늘의 과정을 남겨보세요</h2></div>{localLink("/profile","Goal 추가 ↗")}</div><FeedPrompt locale={locale}/></div>
    <div className="prof-v20-feed-label"><div><span>DISCOVER / FEED</span><h2>지금 사람들이 쌓아가는 것</h2></div>{localLink("/explore?kind=person","사람 발견하기 ↗")}</div>
    <div className="tabs feed-tabs">{["all","following","business","workout","create","study","career","lifestyle"].map(f=><button key={f} className={"pill "+(feed===f?"active":"")} onClick={()=>setFeed(f)}>{f==="all"?t.home.recommended:f==="following"?t.home.following:f.toUpperCase()}</button>)}</div>
    {posts.filter(p=>feed==="all"||feed==="following"||p.domain.toLowerCase()===feed).length?posts.filter(p=>feed==="all"||feed==="following"||p.domain.toLowerCase()===feed).map(post):<div className="empty"><h3>아직 기록이 없어요.</h3><p>다른 관심 분야를 둘러보세요.</p></div>}</>;
  const inbox=<><header className="utility-head"><div><h1>{t.messages.title}</h1><p>{t.messages.subtitle}</p></div><span className="inbox-count-v19">2 NEW</span></header>
    <div className="tabs inbox-tabs">{["전체","TEAM","요청"].map(k=><button key={k} className={"pill "+((kind===k||(k==="전체"&&!["TEAM","요청"].includes(kind)))?"active":"")} onClick={()=>setKind(k)}>{k}</button>)}</div>
    {((kind==="TEAM")?["Studio 03"]:(kind==="요청")?["지우"]:["서윤","도현","Studio 03"]).map((person,i)=><a href="/messages" key={person} className={"conv prof-inbox-row-v19 "+(i===0?"unread":"")} onClick={e=>{e.stopPropagation();e.preventDefault();setChat(person);window.scrollTo(0,0)}}><ProfileAvatar name={person}/><div className="grow"><b>{person}</b><p>{["프로젝트를 같이 이야기해 보고 싶어요.","오늘 기록 잘 봤어요.","다음 주에 만나요."][i]}</p></div><div className="prof-inbox-end-v19"><time>12. 7.</time>{i===0&&<span className="inbox-unread-v19">2</span>}</div></a>)}
    <section className="discover-section inbox-people"><div className="section-title-row"><div><span>PEOPLE</span><h2>함께할 사람</h2></div>{localLink("/explore?kind=person","더 보기","quiet-link")}</div><div className="people-grid">{people.map(p=><article className="person-card" key={p.name}><div className="person-top"><ProfileAvatar name={p.name} size="large"/><div className="grow"><h3>{p.name}</h3><div className="meta">{p.copy}</div></div></div><div className="person-action"><button className="btn secondary" onClick={()=>setChat(p.name)}>메시지</button></div></article>)}</div></section></>;
  const conversation=<><header className="utility-head thread-head"><div><button className="btn secondary" onClick={()=>setChat("")}>← 메시지</button><h1>{chat}</h1></div></header>
    <div className="message-list"><div className="msg"><div className="bubble">안녕하세요! 올리신 기록을 읽어봤어요. 프로젝트 이야기를 나누고 싶습니다.</div></div><div className="msg me"><div className="bubble">안녕하세요 :) 반갑습니다!</div></div>{sent.map((s,i)=><div className="msg me" key={i}><div className="bubble">{s}</div></div>)}{polished&&<ThreadScrollAnchor key={chat} lastId={String(sent.length)} ownLast={sent.length>0} locale={locale}/>}</div>
    <form className="message-compose" onSubmit={e=>{e.preventDefault();if(draft.trim()){setSent(old=>[...old,draft.trim()]);setDraft("");}}}><input aria-label="예시 메시지" placeholder="메시지 보내기" value={draft} onChange={e=>setDraft(e.target.value)}/><button className="btn primary" disabled={!draft.trim()}>보내기</button></form></>;
  const explore=<div className="explore-page-v16"><header className="explore-head-v16"><div><h1>탐색</h1><p>사람과 기록, TEAM, 기회를 발견하세요.</p></div></header><form className="explore-search-v16" onSubmit={e=>e.preventDefault()}><input aria-label="예시 검색" placeholder="사람, 기록, 팀, 기회 검색" value={search} onChange={e=>setSearch(e.target.value)}/><button className="explore-search-submit-v16">검색</button></form>
    <div className="tabs"><button className={"pill "+(kind==="기록"?"active":"")} onClick={()=>setKind("기록")}>기록</button><button className={"pill "+(kind==="사람"?"active":"")} onClick={()=>setKind("사람")}>사람</button>{localLink("/team","TEAM","pill")}{localLink("/opportunity","기회","pill")}</div>
    {kind==="사람"?<div className="people-grid">{people.filter(p=>(p.name+p.copy).includes(search)).map(p=><article className="person-card" key={p.name}><div className="person-top"><ProfileAvatar name={p.name} size="large"/><div><h3>{p.name}</h3><p>{p.copy}</p></div></div><button className="btn secondary" onClick={()=>{go("/messages");setChat(p.name)}}>메시지</button></article>)}</div>:<div className="discovery-grid-v16">{posts.filter(p=>(p.body+p.name+p.domain).includes(search)).map(p=><article className="discovery-tile-v8 discovery-tile-v16 tile-record" key={p.id}><button className="discovery-tile-link" style={{background:"transparent",border:0,color:"inherit",textAlign:"left"}} onClick={()=>{setRecord(p);setScreen("/record");window.scrollTo(0,0)}}><div className="tile-topline">{p.domain} / {p.kind}</div><div className="tile-main"><h2>{p.goal}</h2><p>{p.body}</p></div></button><div className="tile-bottom"><span className="meta">{p.name} · 12. 7.</span></div></article>)}</div>}</div>;
  const ownPosts=selectReviewProfilePosts(posts,ownId);
  const profile=<><header className="profile-v2-head"><div className="profile-v2-main"><ProfileAvatar name="나" size="xl"/><div className="profile-identity"><div className="profile-name-line"><h1>Prof. Builder</h1><a className="profile-edit" href="/settings">프로필 편집</a></div><div className="profile-handle">@builder</div><p>매일 조금씩, 나만의 프로젝트를 만들어갑니다.</p><div className="badges profile-domains"><span className="badge">BUSINESS</span><span className="badge">CREATE</span></div></div></div>
    <div className="profile-metrics">{["Goals","Proof","TEAM","Verified"].map((x,i)=><div key={x}><strong>{[1,ownPosts.proofs.length,1,0][i]}</strong><span>{x}</span></div>)}</div>
    <div className="profile-toolbar"><button className="btn secondary" onClick={()=>setNotice("예시 Goal 만들기")}>Goal 추가</button><button className="btn primary" onClick={()=>open()}>기록하기</button><button className="btn secondary" onClick={()=>setNotice("예시 방향 편집")}>방향 설정</button></div></header>
    <section className="prof-v20-trajectory"><header className="prof-v20-trajectory-heading"><span>YOUR TRAJECTORY</span><h2>목표에서 과정으로, 과정에서 결과로.</h2><p>내가 향하는 방향과 지금까지 쌓은 기록을 함께 보여주세요.</p></header><div className="prof-v20-trajectory-grid"><div className="prof-v20-trajectory-feature"><span className="prof-v20-mini-label">01 / GOAL · 나의 목표</span><h3>나의 첫 프로젝트 출시</h3><p>지금 이 목표를 향해 가고 있어요.</p><button className="prof-v20-text-link" onClick={()=>setNotice("예시 Goal")}>목표 살펴보기 ↗</button></div><div className="prof-v20-trajectory-feature"><span className="prof-v20-mini-label">02 / JOURNEY · 나의 과정</span><h3>지금 하고 있는 일을 기록하세요.</h3><p>오늘의 작은 행동도 나중에는 분명한 이야기가 됩니다.</p><button className="prof-v20-inline-cta" onClick={()=>open()}>Journey 기록하기 ↗</button></div></div></section>
    <ProfileTabs sections={[{id:"records",label:"기록",content:ownPosts.records.length?ownPosts.records.map(post):<div className="compact-empty">첫 기록을 남기면 이곳에 쌓여요.</div>},{id:"goals",label:"Goal",content:<div className="empty"><h3>나의 첫 프로젝트 출시</h3><p>지금 진행 중인 목표</p></div>},{id:"proof",label:"Proof",content:ownPosts.proofs.length?ownPosts.proofs.map(post):<div className="compact-empty">해낸 결과가 생기면 Proof로 남겨보세요.</div>},{id:"team",label:"TEAM",content:<div className="empty"><h3>Studio 03</h3><p>함께 만드는 팀</p></div>}]}/></>;
  const placeholder=<><header className="utility-head"><div><h1>{screen==="/team"?"TEAM":screen==="/opportunity"?"기회":screen==="/notifications"?"알림":"설정"}</h1><p>기존 메뉴의 접근 경로를 확인하는 예시 화면입니다.</p></div></header><div className="empty"><h3>{screen==="/team"?"함께할 팀을 찾아보세요":screen==="/opportunity"?"기록을 기회로 연결하세요":"예시 화면"}</h3><p>실제 계정에는 연결되지 않습니다.</p><button className="btn secondary" onClick={()=>go("/")}>홈으로</button></div></>;
  return <div className={"app-frame prof-review-fixture"+(polished?" prof-polish":"")} onClickCapture={anchor}>
    <aside className="desktop-rail"><a className="rail-brand" href="/">Prof.</a><nav className="rail-nav">{menu.map(([path,label,icon])=><a key={path} className={screen===path?"active":""} href={path}><span className="nav-icon"><NavIcon name={icon}/></span><span>{t.nav[label]}</span></a>)}{localLink("/opportunity","기회")}</nav></aside>
    <div className="shell-main"><header className="appbar"><a href="/" className="brand">Prof.</a><div className="appbar-actions"><div className="locale-switcher compact"><div className="locale-options">{(["ko","en"] as const).map(l=><button key={l} aria-pressed={locale===l} className={locale===l?"active":""} onClick={()=>setLocale(l)}>{l==="ko"?"한국어":"EN"}</button>)}</div></div>
    {([["/notifications","bell","알림"],["/explore","search","탐색"],["/messages","message","메시지"]] as const).map(([path,icon,label])=><a key={path} href={path} className="icon-btn" aria-label={label}><NavIcon name={icon}/></a>)}</div></header>
    <main className="page"><div className="prof-review-local" role="status">DESIGN REVIEW · 예시 데이터{notice?" · "+notice:""}</div>{screen==="/"?home:screen==="/explore"?explore:screen==="/profile"?profile:screen==="/messages"?(chat?conversation:inbox):screen==="/record"&&record?<><header className="utility-head"><button className="btn secondary" onClick={()=>go("/")}>← 홈</button></header>{post(record)}<div className="empty"><h3>댓글</h3><p>좋은 기록이에요!</p></div></>:placeholder}</main>
    <button type="button" className="fab" aria-label="새 기록" onClick={()=>open()}><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
    <nav className="bottom-nav" aria-label="주요 메뉴">{menu.map(([path,label,icon])=><a href={path} key={path} className={(screen===path||(polished&&path==="/explore"&&screen==="/opportunity"))?"active":""} aria-current={screen===path?"page":undefined}><span className="nav-icon"><NavIcon name={icon}/></span><span>{t.nav[label]}</span></a>)}</nav>
    {composer&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setComposer(null)}}><div className="sheet composer-v4 composer-media-v9" role="dialog" aria-modal="true" aria-label="예시 기록 작성"><div className="grab"/>{polished&&<header className="prof-compose-head"><h2>새 기록</h2><button className="icon-btn prof-compose-close" aria-label="닫기" onClick={()=>setComposer(null)}>×</button></header>}
    <div className="composer-mode">{(["Journey","Proof"] as const).map(k=><button key={k} className={k===composer?"active":""} onClick={()=>setComposer(k)}>{k==="Journey"?"Journey 기록":"Proof"}</button>)}</div>
    <p className="prof-v20-composer-guidance">{composer==="Journey"?"Journey는 진행한 과정과 오늘의 작은 행동을 남기는 기록이에요.":"Proof는 완료한 결과와 성과를 남기는 기록이에요."}</p>
    <label className="field composer-body">오늘 무엇을 했나요?<textarea rows={5} placeholder="작은 과정부터 남겨보세요." value={body} onChange={e=>setBody(e.target.value)} maxLength={5000}/></label><p className="prof-v20-character-count">{body.length} / 5,000</p>
    {polished?<details className="prof-writing-starters"><summary>기록 시작 문구</summary><div className="onboarding-examples"><button className="btn secondary" onClick={()=>setBody(old=>old?old+"\n오늘 진행한 일은...":"오늘 진행한 일은...")}>오늘 진행한 일은...</button></div></details>:<div className="onboarding-examples"><button className="btn secondary" onClick={()=>setBody("오늘 진행한 일은...")}>오늘 진행한 일은...</button></div>}
    <div className="composer-links"><label className="field compact-field">Goal<select><option>나의 첫 프로젝트 출시</option><option>연결 안 함</option></select></label><label className="field compact-field">TEAM<select><option>연결 안 함</option><option>Studio 03</option></select></label></div>
    <label className="field compact-field">공개 범위<select><option>전체 공개</option><option>나만 보기</option></select></label><p className="prof-v20-visibility-help">예시 기록은 실제 게시되지 않습니다.</p>
    <div className="row composer-actions"><button className="btn secondary full" onClick={()=>setComposer(null)}>취소</button><button className="btn primary full" disabled={!body.trim()} onClick={()=>{setPosts(old=>[{id:Date.now(),authorId:ownId,name:"나",handle:"builder",domain:"BUSINESS",kind:composer,body:body.trim(),goal:"나의 첫 프로젝트 출시"},...old]);setBody("");setComposer(null);go("/");setFeed("all");setNotice("예시 기록을 추가했어요.");}}>게시하기</button></div></div></div>}
    </div></div>;
}
