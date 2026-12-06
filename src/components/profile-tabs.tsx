"use client";

import { useState, type ReactNode } from "react";

type ProfileSection = { id: string; label: string; content: ReactNode };
export function ProfileTabs({ sections }: { sections: ProfileSection[] }) {
  const [active,setActive]=useState(sections[0]?.id||"record");
  const selected=sections.find(x=>x.id===active)||sections[0];
  if(!selected) return null;

  return <div className="profile-tabs-v16">
    <nav className="profile-tab-nav-v16" role="tablist" aria-label="프로필 활동 유형">
      {sections.map(section=><button type="button" key={section.id}
        id={`profile-tab-${section.id}`}
        role="tab" aria-selected={selected.id===section.id}
        aria-controls={`profile-panel-${section.id}`}
        className={selected.id===section.id?"active":""}
        tabIndex={selected.id===section.id?0:-1}
        onKeyDown={event=>{
          if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
          event.preventDefault();
          const index=sections.findIndex(item=>item.id===section.id);
          const nextIndex=event.key==="Home"?0:event.key==="End"?sections.length-1
            :(index+(event.key==="ArrowRight"?1:-1)+sections.length)%sections.length;
          setActive(sections[nextIndex].id);
          const tabs=event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
          tabs?.[nextIndex]?.focus();
        }}
        onClick={()=>setActive(section.id)}>{section.label}</button>)}
    </nav>
    <div role="tabpanel" id={`profile-panel-${selected.id}`}
      aria-labelledby={`profile-tab-${selected.id}`} className="profile-tab-panel-v16">
      {selected.content}
    </div>
  </div>;
}
