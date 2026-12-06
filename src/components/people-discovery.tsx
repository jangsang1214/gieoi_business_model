import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ProfileAvatar } from "@/components/profile-avatar";
import { FollowButton } from "@/components/follow-button";
import { RecommendationActions } from "@/components/recommendation-actions";
import { PeopleImpressionTracker } from "@/components/people-impression-tracker";
import { feedbackCandidateIds, visiblePeopleIds, type PeopleFeedback, type PeopleView } from "@/lib/people-discovery-feedback";
import { rankPeopleByEvidence, type PublicGoal, type PublicProof, type PublicRecord } from "@/lib/people-discovery";

type DatabaseClient = Awaited<ReturnType<typeof requireUser>>["supabase"];
type Props = {
  supabase: DatabaseClient;
  userId: string;
  locale: "ko" | "en";
  q: string;
  domain: string;
  sort: "recent" | "relevant";
  page: number;
  viewerDomains: string[];
  viewerOpenTo: string[];
  followedIds: Set<string>;
  view: PeopleView;
  feedback: PeopleFeedback[];
};

export async function PeopleDiscovery({
  supabase, userId, locale, q, domain, sort, page, viewerDomains, viewerOpenTo, followedIds, view, feedback,
}: Props) {
  const en = locale === "en";
  const pageSize = 12;
  const selectedIds = feedbackCandidateIds(feedback,view);
  // Bounded beta candidate pool, ranked *before* pagination.
  let profilesQuery = supabase.from("profiles")
    .select("id,display_name,handle,headline,bio,avatar_url,primary_domains,open_to,created_at")
    .eq("discoverable",true).neq("id",userId)
    .order("created_at",{ascending:false}).limit(96);
  if (domain) profilesQuery = profilesQuery.contains("primary_domains",[domain]);
  if (view!=="recommended" && selectedIds.length) profilesQuery = profilesQuery.in("id",selectedIds);
  if (q) profilesQuery = profilesQuery.or(
    "display_name.ilike.%" + q + "%,handle.ilike.%" + q
      + "%,headline.ilike.%" + q + "%,bio.ilike.%" + q + "%"
  );

  const [profileResult,viewerGoalsResult] = await Promise.all([
    (view==="recommended" || selectedIds.length) ? profilesQuery : Promise.resolve({data:[],error:null}),
    supabase.from("goals").select("domain").eq("owner_id",userId).eq("status","active").limit(24),
  ]);
  if (profileResult.error) return <div role="alert" className="people-discovery-notice">
    {en ? "Unable to load people right now. Please retry." : "사람을 불러오지 못했습니다. 다시 시도해 주세요."}
  </div>;

  const people = profileResult.data ?? [];
  const ids = people.map(person=>person.id);
  const [goalsResult,proofsResult,recordsResult] = ids.length ? await Promise.all([
    supabase.from("goals").select("id,owner_id,title,domain,created_at,visibility,status")
      .eq("visibility","public").in("owner_id",ids).order("created_at",{ascending:false}).limit(192),
    supabase.from("proofs").select("id,owner_id,title,domain,happened_at,visibility")
      .eq("visibility","public").in("owner_id",ids).order("happened_at",{ascending:false}).limit(192),
    supabase.from("records").select("id,author_id,body,domain,occurred_at,visibility,type")
      .eq("visibility","public").in("author_id",ids)
      .gte("occurred_at",new Date(Date.now()-120*86_400_000).toISOString())
      .order("occurred_at",{ascending:false}).limit(360),
  ]) : [
    {data:[] as (PublicGoal & {owner_id:string})[],error:null},
    {data:[] as (PublicProof & {owner_id:string})[],error:null},
    {data:[] as (PublicRecord & {author_id:string})[],error:null},
  ];

  const incomplete = Boolean(goalsResult.error || proofsResult.error || recordsResult.error || viewerGoalsResult.error);
  const goalMap = new Map<string,PublicGoal[]>();
  const proofMap = new Map<string,PublicProof[]>();
  const recordMap = new Map<string,PublicRecord[]>();
  for (const g of goalsResult.data ?? []) {
    const rows = goalMap.get(g.owner_id) ?? [];
    rows.push({id:g.id,title:g.title,domain:g.domain,created_at:g.created_at,visibility:g.visibility,status:g.status});
    goalMap.set(g.owner_id,rows);
  }
  for (const p of proofsResult.data ?? []) {
    const rows = proofMap.get(p.owner_id) ?? [];
    rows.push({id:p.id,title:p.title,domain:p.domain,happened_at:p.happened_at,visibility:p.visibility});
    proofMap.set(p.owner_id,rows);
  }
  for (const r of recordsResult.data ?? []) {
    const rows = recordMap.get(r.author_id) ?? [];
    rows.push({id:r.id,body:r.body,domain:r.domain,occurred_at:r.occurred_at,visibility:r.visibility,type:r.type});
    recordMap.set(r.author_id,rows);
  }

  const viewerGoalDomains = (viewerGoalsResult.data ?? []).map(goal=>goal.domain);
  const ranked = rankPeopleByEvidence({
    domains:viewerDomains, goalDomains:viewerGoalDomains, openTo:viewerOpenTo,
  }, people.map(p=>({
    id:p.id,createdAt:p.created_at,domains:p.primary_domains ?? [],
    openTo:p.open_to ?? [],followed:followedIds.has(p.id),
    goals:goalMap.get(p.id) ?? [],proofs:proofMap.get(p.id) ?? [],records:recordMap.get(p.id) ?? [],
  })),locale);

  if (sort === "recent") {
    ranked.sort((a,b)=>Date.parse(b.latestActivityAt || b.createdAt) - Date.parse(a.latestActivityAt || a.createdAt)
      || a.id.localeCompare(b.id));
  }
  const allowed = new Set(visiblePeopleIds(ranked.map(person=>person.id),feedback,view));
  const filtered = ranked.filter(person=>allowed.has(person.id));
  const peopleById = new Map(people.map(p=>[p.id,p]));
  const visible = filtered.slice((page-1)*pageSize,page*pageSize);
  const hasMore = page*pageSize<filtered.length;
  function pageHref(nextPage:number) {
    const params = new URLSearchParams({kind:"person"});
    if (q) params.set("q",q);
    if (domain) params.set("domain",domain);
    if (sort==="recent") params.set("sort","recent");
    if (nextPage>1) params.set("page",String(nextPage));
    if (view!=="recommended") params.set("view",view);
    return "/explore?" + params.toString();
  }
  function viewHref(nextView: PeopleView) {
    const params = new URLSearchParams({kind:"person"});
    if(q) params.set("q",q);
    if(domain) params.set("domain",domain);
    if(sort==="recent") params.set("sort","recent");
    if(nextView!=="recommended") params.set("view",nextView);
    return "/explore?" + params.toString();
  }

  return <section className="people-discovery-v1" aria-labelledby="people-discovery-title">
    <header className="people-discovery-heading">
      <div>
        <span className="people-discovery-kicker">PROF. / PEOPLE DISCOVERY</span>
        <h2 id="people-discovery-title">{en?"Find people through their work":"해온 일을 보고, 사람을 발견하세요."}</h2>
        <p>{en
          ? "Discover people through shared interests and public Goals, Journey and Proof. Open each source to learn more."
          : "관심 분야와 공개 Goal·Journey·Proof를 근거로 추천합니다. 근거를 클릭해 실제 기록을 살펴보세요."}</p>
      </div>
      <span className="people-discovery-count">{en?"People: ":"대상 "}{filtered.length}</span>
    </header>
    <div className="prof-v20-discovery-how" aria-label={en?"How recommendations work":"사람 탐색 사용 방법"}>
      <div><b>01</b><span>{en?"Review public activity":"공개 활동 확인"}</span></div>
      <div><b>02</b><span>{en?"Open the evidence":"추천 근거 살펴보기"}</span></div>
      <div><b>03</b><span>{en?"Follow or message":"팔로우·메시지로 연결"}</span></div>
    </div>
    <nav className="people-discovery-views" aria-label={en?"Recommendation preferences":"추천 보기"}>
      {([
        ["recommended",en?"Recommended":"추천"],
        ["saved",en?"Saved":"저장"],
        ["hidden",en?"Hidden":"숨김"],
      ] as const).map(([value,label])=><Link key={value}
        href={viewHref(value)} className={view===value?"active":""}
        aria-current={view===value?"page":undefined}>{label}</Link>)}
    </nav>
    {!viewerDomains.length && !viewerGoalDomains.length && view==="recommended" && <div className="people-discovery-notice">
      {en?"Add your interests or a Goal for more relevant results.":"관심 분야나 Goal을 설정하면 나와 관련 있는 활동을 더 잘 발견할 수 있어요."}
      {" "}<Link href="/settings">{en?"Edit interests":"관심 분야 설정"} →</Link>
    </div>}
    {incomplete && <div className="people-discovery-notice" role="alert">
      {en?"Some public activity could not be loaded. Recommendations may be incomplete.":"일부 공개 활동을 불러오지 못해 추천 근거가 불완전할 수 있어요."}
    </div>}
    {visible.length ? <>
      <PeopleImpressionTracker userId={userId}/>
      <div className="people-discovery-grid">
      {visible.map(item=>{
        const profile = peopleById.get(item.id);
        if(!profile) return null;
        const name = profile.display_name || profile.handle || (en?"Prof. member":"Prof. 사용자");
        return <article className="people-discovery-card" key={item.id} data-person-id={item.id}>
          <div className="people-card-topline">
            <span>PEOPLE</span>
            <span>{item.sharedDomains.length ? (en?"SHARED INTEREST":"공통 관심 분야") :
              item.publicActivityCount ? (en?"PUBLIC WORK":"공개 활동") : (en?"PROFILE":"프로필")}</span>
          </div>
          <div className="people-card-identity">
            <Link href={"/profile/"+item.id+"?from=people"} aria-label={name}>
              <ProfileAvatar userId={profile.avatar_url?item.id:null} name={name} version={profile.avatar_url} size="large"/>
            </Link>
            <div className="people-card-name">
              <h3><Link href={"/profile/"+item.id+"?from=people"}>{name}</Link></h3>
              {profile.handle && <small>@{profile.handle}</small>}
            </div>
          </div>
          <p className="people-card-headline">{profile.headline || profile.bio ||
            (en?"Explore this person's profile.":"프로필에서 어떤 일을 하는지 확인해 보세요.")}</p>
          <div className="people-card-tags">
            {(profile.primary_domains??[]).slice(0,3).map((tag:string)=><span key={tag}>{tag.toUpperCase()}</span>)}
          </div>
          <div className="people-card-evidence">
            <div className="people-card-evidence-head">
              <strong>{en?"Why this person?":"추천 근거"}</strong>
              <small>{incomplete ? (en?"Data incomplete":"자료 일부 미확인")
                : item.publicActivityCount ? (en?"Public evidence":"공개 활동 기준")
                  : (en?"Limited evidence":"공개 활동 근거 부족")}</small>
            </div>
            {item.evidence.length ? <ul>
              {item.evidence.map((reason,index)=><li key={reason.kind+"-"+index}>
                <span className={"people-evidence-mark people-evidence-"+reason.kind} aria-hidden="true"/>
                {reason.href ? <Link href={reason.href}>{reason.label}<span aria-hidden="true"> ↗</span></Link>
                  : <span>{reason.label}</span>}
              </li>)}
            </ul> : <p className="people-card-limited">{en
              ? "Not enough public work to explain a recommendation. You can still explore the profile."
              : "추천 근거로 볼 공개 활동이 아직 적어요. 프로필은 직접 확인할 수 있습니다."}</p>}
          </div>
          <div className="people-card-actions">
            <Link className="people-profile-link" href={"/profile/"+item.id+"?from=people"}>
              {en?"View profile":"프로필 보기"} <span aria-hidden="true">↗</span>
            </Link>
            <FollowButton me={userId} target={item.id} initiallyFollowing={item.followed} locale={locale}/>
          </div>
          <RecommendationActions userId={userId} targetType="profile" targetId={item.id}
            initialState={feedback.find(row=>row.target_id===item.id)?.state ?? null} locale={locale}/>
        </article>;
      })}
    </div></> : <div className="people-discovery-empty">
      <h3>{view==="saved" ? (en?"No saved people yet.":"저장한 사람이 아직 없어요.") :
        view==="hidden" ? (en?"No hidden recommendations.":"숨긴 추천이 없어요.") :
        (en?"No people found in this search.":"이번 조건에 맞는 사람이 아직 없어요.")}</h3>
      <p>{view==="recommended"
        ? (en?"Try a different search or invite a collaborator.":"검색어나 분야를 바꿔보거나 함께할 사람을 초대해 보세요.")
        : (en?"Switch to Recommended to find more people.":"추천 탭에서 사람을 발견한 다음 저장·숨김을 관리할 수 있어요.")}</p>
      <Link href="/explore?kind=person">{en?"Clear filters":"필터 초기화"} →</Link>
    </div>}
    {(page>1 || hasMore) && <nav className="people-discovery-pages" aria-label={en?"People pages":"사람 탐색 페이지"}>
      {page>1 && <Link href={pageHref(page-1)}>← {en?"Previous":"이전"}</Link>}
      <span>{page} / {Math.max(1,Math.ceil(filtered.length/pageSize))}</span>
      {hasMore && <Link href={pageHref(page+1)}>{en?"More people":"다음 사람"} →</Link>}
    </nav>}
    <p className="people-discovery-disclaimer">{en
      ? "Based on public, self-reported information. This is not a verified skills rating or guaranteed fit. Beta ranking considers up to 96 recently registered discoverable profiles."
      : "공개된 사용자 작성 기록 기준이며 역량 인증이나 협업 적합도 보장이 아닙니다. 초기 베타 추천은 최근 등록된 공개 프로필 최대 96명을 대상으로 합니다."}</p>
    <p className="people-tracking-note">{en
      ? "Card impressions and profile visits may be recorded to measure discovery usage. Only your own saved or hidden preferences are visible to you."
      : "추천 카드 노출과 프로필 방문은 서비스 이용 흐름을 파악하기 위해 기록될 수 있어요. 저장·숨김 선택은 본인의 추천 설정에만 반영돼요."}
      {" "}<Link href="/settings/privacy">{en?"Privacy & account data":"개인정보 및 계정 데이터"}</Link>
    </p>
  </section>;
}
