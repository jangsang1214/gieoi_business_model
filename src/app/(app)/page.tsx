import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { FeedPrompt } from "@/components/feed-prompt";
import { RecordMedia } from "@/components/record-media";
import { HomeMomentum } from "@/components/home-momentum";
import { ProfileAvatar } from "@/components/profile-avatar";
import { RecordSocialActions } from "@/components/record-social-actions";
import { getLocale } from "@/lib/i18n-server";
import { messagesFor } from "@/lib/i18n";
import { recordReactions } from "@/lib/record-reactions";

const domains = ["business", "workout", "create", "study", "career", "lifestyle"] as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ domain?: string; feed?: string }> }) {
  const { supabase, userId } = await requireUser();
  const locale = await getLocale();
  const t = messagesFor(locale);
  const params = await searchParams;
  const selectedDomain = domains.includes(params.domain as (typeof domains)[number]) ? params.domain : null;
  const followingOnly = params.feed === "following";

  const [{ data: me }, { data: myGoals }, { data: memberships }, { count: myRecordCount }, { data: following }, { count: recentCount }] = await Promise.all([
    supabase.from("profiles").select("primary_domains").eq("id", userId).single(),
    supabase.from("goals").select("id,domain,title").eq("owner_id", userId).eq("status", "active").order("created_at",{ascending:false}).limit(24),
    supabase.from("team_members").select("team_id").eq("user_id", userId).eq("status", "active"),
    supabase.from("records").select("id",{head:true,count:"exact"}).eq("author_id",userId),
    supabase.from("follows").select("following_id").eq("follower_id",userId),
    supabase.from("records").select("id",{head:true,count:"exact"}).eq("author_id",userId).gte("created_at",new Date(Date.now()-7*864e5).toISOString()),
  ]);

  // The RPC stores one server-dated visit per member per day; analytics must not block home.
  try { await supabase.rpc("prof_mark_beta_active"); } catch { /* metrics are best-effort */ }
  const followed = new Set<string>((following || []).map((f: any) => f.following_id));
  let recordsQuery = supabase
    .from("records")
    .select("id,body,media,visibility,domain,type,occurred_at,author_id,profiles!records_author_id_fkey(display_name,handle,avatar_url),goals(id,title,domain),teams(id,name)")
    .neq("visibility","private")
    .order("occurred_at", { ascending: false })
    .limit(selectedDomain ? 30 : 60);
  if (selectedDomain) recordsQuery = recordsQuery.eq("domain", selectedDomain);
  if (followingOnly && followed.size) recordsQuery = recordsQuery.in("author_id",[...followed]);
  const { data: records } = followingOnly && !followed.size ? {data: []} : await recordsQuery;

  const preferred = new Set<string>([...(me?.primary_domains || []), ...(myGoals || []).map((g: any) => g.domain)]);
  const myTeams = new Set<string>((memberships || []).map((m: any) => m.team_id));
  const ranked = selectedDomain || followingOnly ? (records || []) : [...(records || [])].sort((a: any, b: any) => {
    const score = (r: any) => {
      const ageHours = Math.max(0, (Date.now() - new Date(r.occurred_at).getTime()) / 36e5);
      const recency = Math.max(0, 42 - ageHours / 5);
      return recency
        + (followed.has(r.author_id) ? 36 : 0)
        + (preferred.has(r.domain) ? 22 : 0)
        + (r.goals?.id ? 10 : 0)
        + (r.teams?.id && myTeams.has(r.teams.id) ? 28 : 0)
        + (r.type === "proof" ? 8 : 0);
    };
    return score(b) - score(a);
  });
  const feed = ranked.slice(0, 30);
  const feedIds = feed.map((r: {id:string}) => r.id);
  const reactions = await recordReactions(supabase, feedIds, userId);

  return (
    <>
      <HomeMomentum locale={locale}
        progress={{hasDomain:Boolean(me?.primary_domains?.length),hasGoal:Boolean(myGoals?.length),
          hasRecord:Boolean(myRecordCount),hasFollowing:Boolean(following?.length)}}
        currentGoalTitle={myGoals?.[0]?.title} currentGoalId={myGoals?.[0]?.id} recentCount={recentCount ?? undefined}/>
      {Boolean(myGoals?.length) && Boolean(myRecordCount) && <div className="prof-v20-create-section">
        <div className="prof-v20-section-heading">
          <div><span>JOURNEY / PROOF</span><h2>{locale==="en"?"Keep your story moving":"오늘의 과정을 남겨보세요"}</h2></div>
          <Link href="/profile?create=goal">{locale==="en"?"Add Goal":"Goal 추가"} ↗</Link>
        </div>
        <FeedPrompt locale={locale} />
      </div>}
      <div className="prof-v20-feed-label">
        <div><span>DISCOVER / FEED</span><h2>{locale==="en"?"What people are building":"지금 사람들이 쌓아가는 것"}</h2></div>
        <Link href="/explore?kind=person">{locale==="en"?"Discover people":"사람 발견하기"} ↗</Link>
      </div>

      <div className="tabs feed-tabs">
        <Link href="/" className={`pill ${!followingOnly && !selectedDomain ? "active" : ""}`}>{t.home.recommended}</Link>
        <Link href="/?feed=following" className={`pill ${followingOnly ? "active" : ""}`}>{t.home.following}</Link>
        {domains.map((domain) => <Link key={domain} href={`/?domain=${domain}`} className={`pill ${selectedDomain === domain ? "active" : ""}`}>{domain.toUpperCase()}</Link>)}
      </div>

      {!feed.length ? (
        <div className="empty feed-empty">
          <h3>{followingOnly ? t.home.noFollowing : (locale==="en"?"Your story starts here":"아직 기록이 많지 않아요")}</h3>
          <p>{followingOnly ? t.home.followingHint : (locale==="en"?"Keep your own progress even before others join.":"다른 사람이 없어도 내 목표와 과정을 기록할 수 있어요.")}</p>
          <Link href={followingOnly?"/explore":"/profile"} className="inline-action">{followingOnly?t.home.explore:(locale==="en"?"My progress":"내 삶 기록")} →</Link>
        </div>
      ) : feed.map((r: any) => {
        const profileHref = r.author_id === userId ? "/profile" : `/profile/${r.author_id}`;
        return <article className="post social-post" key={r.id}>
          <div className="post-head">
            <Link href={profileHref} className="avatar-link"><ProfileAvatar userId={r.profiles?.avatar_url ? r.author_id : null} name={r.profiles?.display_name} version={r.profiles?.avatar_url}/></Link>
            <div className="grow">
              <div className="post-user-line"><Link href={profileHref}><b>{r.profiles?.display_name || r.profiles?.handle || t.common.unknownUser}</b></Link>{r.profiles?.handle && <span>@{r.profiles.handle}</span>}</div>
              <div className="meta">{new Date(r.occurred_at).toLocaleDateString("ko-KR")}</div>
            </div>
            <div className="type-tag">{String(r.domain).toUpperCase()}{r.type === "proof" && <span>PROOF</span>}</div>
          </div>
          <div className="post-copy">
            <p>{r.body}</p>
            <RecordMedia media={r.media} />
            <RecordSocialActions recordId={r.id} userId={userId} locale={locale}
              initiallyLiked={reactions.get(r.id)?.liked ?? false} initialLikes={reactions.get(r.id)?.count ?? 0}
              unavailable={reactions.get(r.id)?.unavailable ?? true}
              commentsAllowed={r.visibility === "public"}/>
            {(r.goals?.title || r.teams?.name) && <div className="linked">
              {r.goals?.title && <span className="chip">Goal · {r.goals.title}</span>}
              {r.teams?.name && <Link href={`/team/${r.teams.id}`} className="chip chip-link">TEAM · {r.teams.name}</Link>}
            </div>}
          </div>
        </article>;
      })}
    </>
  );
}
