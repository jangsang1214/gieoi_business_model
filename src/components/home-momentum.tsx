"use client";

import Link from "next/link";
import { getHomeProgress, type HomeProgressInput, type HomeStage } from "@/lib/home-progress";
import type { Locale } from "@/lib/i18n";

type Copy = { eyebrow:string; title:string; description:string; action:string; href?:string; compose?:boolean };

const copy: Record<Locale,Record<HomeStage,Copy>> = {
  ko:{
    interests: {eyebrow:"나의 시작",title:"당신은 무엇을 쌓아가고 있나요?",description:"관심 분야를 선택하면 목표와 기록, 사람을 더 쉽게 연결할 수 있어요.",action:"관심 분야 선택하기",href:"/settings"},
    goal:{eyebrow:"첫 번째 목표",title:"하나의 목표에서 시작하세요.",description:"운동, 공부, 프로젝트. 지금 이루고 싶은 일을 하나만 정해 보세요.",action:"첫 목표 만들기",href:"/profile?create=goal"},
    journey:{eyebrow:"오늘의 행동",title:"오늘 쌓은 것을 기록하세요.",description:"거창한 성과가 아니어도 좋아요. 작은 과정이 쌓이면 당신의 이야기가 됩니다.",action:"과정 기록하기",compose:true},
    people:{eyebrow:"새로운 연결",title:"당신과 같은 방향의 사람을 만나세요.",description:"공개 목표와 실제 활동을 보고 관심 있는 사람과 연결해 보세요.",action:"사람 발견하기",href:"/explore?kind=person"},
    continue:{eyebrow:"KEEP BUILDING",title:"당신의 과정이 기회가 됩니다.",description:"오늘의 기록을 남기고, 쌓아온 결과를 다음 연결로 이어가 보세요.",action:"오늘의 과정 남기기",compose:true},
  },
  en:{
    interests:{eyebrow:"YOUR START",title:"What are you building?",description:"Choose your interests to connect goals, activity and people.",action:"Choose interests",href:"/settings"},
    goal:{eyebrow:"YOUR FIRST GOAL",title:"Start with one clear goal.",description:"A project, a workout or something to learn. Begin with what matters to you.",action:"Create your first Goal",href:"/profile?create=goal"},
    journey:{eyebrow:"TODAY'S WORK",title:"Record what you did today.",description:"It doesn't need to be a big achievement. Small steps become your story.",action:"Write a Journey",compose:true},
    people:{eyebrow:"FIND YOUR PEOPLE",title:"Meet people building in your direction.",description:"Explore public goals and real activity before making a connection.",action:"Discover people",href:"/explore?kind=person"},
    continue:{eyebrow:"KEEP BUILDING",title:"Let your progress open doors.",description:"Share today's work and connect your proof to new opportunities.",action:"Write today's Journey",compose:true},
  },
};

export function HomeMomentum({
  locale, progress, currentGoalTitle, currentGoalId, recentCount,
}: { locale: Locale; progress: HomeProgressInput; currentGoalTitle?: string | null; currentGoalId?: string | null; recentCount?: number }) {
  const data = getHomeProgress(progress);
  const c = copy[locale][data.stage];
  const en = locale === "en";
  const openJourney = () => window.dispatchEvent(new CustomEvent("gieoi:compose", {detail:{type:"journey",goalId:currentGoalId || undefined}}));
  const steps = en ? ["Interests","Goal","Journey","People"] : ["관심 분야","목표","기록","연결"];
  const done = [progress.hasDomain,progress.hasGoal,progress.hasRecord,progress.hasFollowing];

  return <section className="prof-v20-momentum" aria-labelledby="prof-v20-momentum-title">
    <div className="prof-v20-momentum-top">
      <span>PROF. YOUR LIFE.</span>
      <span>{en ? "YOUR NEXT STEP" : "나의 다음 단계"}</span>
    </div>
    <div className="prof-v20-momentum-copy">
      <p className="prof-v20-eyebrow">{c.eyebrow}</p>
      <h1 id="prof-v20-momentum-title">{c.title}</h1>
      <p className="prof-v20-description">{c.description}</p>
      {currentGoalTitle && <p className="prof-v20-active-goal"><span>{en?"IN PROGRESS":"진행 중인 목표"}</span><b>{currentGoalTitle}</b></p>}
      <div className="prof-v20-primary-row">
        {c.compose ? <button type="button" onClick={openJourney} className="prof-v20-primary-action">{c.action} <span aria-hidden="true">↗</span></button>
          : <Link href={c.href!} className="prof-v20-primary-action">{c.action} <span aria-hidden="true">↗</span></Link>}
        {progress.hasRecord && <Link href="/opportunity" className="prof-v20-secondary-action">{en?"Explore opportunities":"기회 둘러보기"} <span aria-hidden="true">↗</span></Link>}
      </div>
    </div>
    <div className="prof-v20-momentum-foot">
      {typeof recentCount === "number" && progress.hasRecord && <p className="meta">{en ? `Your last 7 days: ${recentCount} records` : `최근 7일 · 나의 기록 ${recentCount}개`}</p>}
      <div className="prof-v20-progress-label">
        <span>{en?"YOUR FOUNDATION":"나의 시작 준비"}</span>
        <strong>{data.completed} / {data.total}</strong>
      </div>
      <div className="prof-v20-progress-track" role="progressbar" aria-label={en?"Onboarding progress":"시작 준비 진행률"}
        aria-valuemin={0} aria-valuemax={4} aria-valuenow={data.completed}>
        <span style={{width:data.percentage+"%"}}/>
      </div>
      <div className="prof-v20-checkpoints">
        {steps.map((step,i)=><span key={step} className={done[i]?"done":""}>{done[i]?"✓":String(i+1).padStart(2,"0")} {step}</span>)}
      </div>
    </div>
  </section>;
}
