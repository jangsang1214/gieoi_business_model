"use client";
import {useState} from "react";
export function ReviewCompare(){
  const [version,setVersion]=useState<"before"|"after">("after");
  return <div className="prof-compare">
    <header className="prof-compare-head"><div><span>PROF. / CONTINUITY STUDY</span><h1>익숙한 Prof. 더 자연스럽게.</h1><p>동일한 화면과 예시 데이터로 기존 디자인과 개선 디자인을 비교하세요. 실제 계정·DB와 연결되지 않습니다.</p><a className="prof-compare-direct" href="/ui-review/sample?style=after">휴대폰 전체 화면으로 체험 ↗</a></div>
      <div className="prof-compare-toggle"><button aria-pressed={version==="before"} onClick={()=>setVersion("before")}>기존 UI</button><button aria-pressed={version==="after"} onClick={()=>setVersion("after")}>개선 UI</button></div>
    </header>
    <div className="prof-compare-frames">
      <section className={version==="before"?"selected":""}><div className="prof-compare-label"><b>01 · 기존 UI</b><span>원래 디자인 기준</span></div><iframe title="Prof. 기존 모바일 UI" src="/ui-review/sample?style=before"/></section>
      <section className={version==="after"?"selected":""}><div className="prof-compare-label"><b>02 · 개선 UI</b><span>기존 정체성 유지</span></div><iframe title="Prof. 개선 모바일 UI" src="/ui-review/sample?style=after"/></section>
    </div>
  </div>;
}
