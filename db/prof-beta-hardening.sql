-- Prof. 2026-12-08 closed-beta hardening. Apply to isolated staging FIRST.
-- No existing rows deleted; unverified historical counters/badges require a separate operator audit.
begin;

-- Restrict direct writes, even through PostgREST. The message timestamp trigger is privileged.
create or replace function private.prof_guard_conversation() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.participant_ids is distinct from old.participant_ids
       or new.kind is distinct from old.kind or new.team_id is distinct from old.team_id
       or new.created_by is distinct from old.created_by then
      raise exception 'Conversation membership is immutable' using errcode='42501';
    end if;
    return new;
  end if;
  if new.kind <> 'team' then
    if new.team_id is not null then raise exception 'Private conversation cannot have a team' using errcode='22023'; end if;
    if cardinality(new.participant_ids) <> 2 or new.participant_ids[1] is null
       or new.participant_ids[2] is null or new.participant_ids[1] = new.participant_ids[2]
       or not (new.created_by = any(new.participant_ids)) then
      raise exception 'A private conversation requires two distinct participants' using errcode='22023';
    end if;
  else
    if new.team_id is null or cardinality(new.participant_ids)<1
       or array_position(new.participant_ids,null) is not null
       or not (new.created_by = any(new.participant_ids))
       or cardinality(new.participant_ids) <> (select count(distinct u) from unnest(new.participant_ids) u)
       or exists(select 1 from unnest(new.participant_ids) u where not exists(
         select 1 from public.team_members m where m.team_id=new.team_id and m.user_id=u and m.status='active')) then
      raise exception 'Only active team members may participate' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.prof_guard_conversation() from public,anon,authenticated;
drop trigger if exists prof_guard_conversation on public.conversations;
create trigger prof_guard_conversation before insert or update on public.conversations
for each row execute function private.prof_guard_conversation();
-- Former team members cannot view new or historical team messages through the conversation policy.
drop policy if exists prof_team_conversation_membership on public.conversations;
create policy prof_team_conversation_membership on public.conversations as restrictive for select to authenticated
using (kind <> 'team' or exists(select 1 from public.team_members m where m.team_id=conversations.team_id and m.user_id=(select auth.uid()) and m.status='active'));

-- Users may create opportunities, but cannot issue verification or retain a badge
-- after changing the verified organisation. Existing legitimate verification preserved.
create or replace function private.prof_guard_organization() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('authenticated','anon') then
    if tg_op='INSERT' then
      if new.verified_organization then raise exception 'Verification is operator-only' using errcode='42501'; end if;
    else
      if new.verified_organization is distinct from old.verified_organization then
        raise exception 'Verification is operator-only' using errcode='42501';
      end if;
      if new.organization_name is distinct from old.organization_name then new.verified_organization=false; end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function private.prof_guard_organization() from public,anon,authenticated;
drop trigger if exists prof_guard_organization on public.opportunities;
create trigger prof_guard_organization before insert or update on public.opportunities
for each row execute function private.prof_guard_organization();

create or replace function private.prof_guard_direction_stats() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user not in ('authenticated','anon') then return new; end if;
  if tg_op='INSERT' then
    if row(new.evidence_count,new.verified_evidence_count,new.active_weeks_12,new.team_continuity_months,new.launches_count)
       is distinct from row(0,0,0,0,0) then raise exception 'Activity counters are not self-reported' using errcode='42501'; end if;
  else
    if row(new.evidence_count,new.verified_evidence_count,new.active_weeks_12,new.team_continuity_months,new.launches_count)
       is distinct from row(old.evidence_count,old.verified_evidence_count,old.active_weeks_12,old.team_continuity_months,old.launches_count)
       then raise exception 'Activity counters are not self-reported' using errcode='42501'; end if;
  end if;
  return new;
end $$;
revoke all on function private.prof_guard_direction_stats() from public,anon,authenticated;
drop trigger if exists prof_guard_direction_stats on public.direction_profiles;
create trigger prof_guard_direction_stats before insert or update on public.direction_profiles
for each row execute function private.prof_guard_direction_stats();

-- No anonymous access to records/profiles/media is added. A DB-level opt-in
-- permits only a small textual excerpt through a dedicated function.
alter table public.records add column if not exists external_share_enabled boolean not null default false;
create or replace function private.prof_reset_external_share() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.visibility <> 'public' then new.external_share_enabled=false;
  elsif tg_op='UPDATE' then
    if new.body is distinct from old.body then new.external_share_enabled=false; end if;
  end if;
  return new;
end $$;
revoke all on function private.prof_reset_external_share() from public,anon,authenticated;
drop trigger if exists prof_reset_external_share on public.records;
create trigger prof_reset_external_share before insert or update on public.records
for each row execute function private.prof_reset_external_share();

create schema if not exists prof_share_private;
revoke all on schema prof_share_private from public,anon,authenticated;
create or replace function prof_share_private.prof_share_excerpt(p_id uuid)
returns table(excerpt text, record_kind text)
language sql stable security definer set search_path='' as $$
  select left(r.body,500),r.type::text from public.records r
  join public.profiles p on p.id=r.author_id
  where r.id=p_id and r.external_share_enabled and r.visibility='public' and p.discoverable and length(trim(r.body))>0
$$;
revoke all on function prof_share_private.prof_share_excerpt(uuid) from public,anon,authenticated;
-- Only grant schema USAGE needed for this narrow helper; no object-wide grants.
grant usage on schema prof_share_private to anon,authenticated;
grant execute on function prof_share_private.prof_share_excerpt(uuid) to anon,authenticated;
create or replace function public.prof_share_excerpt(p_id uuid)
returns table(excerpt text, record_kind text)
language sql stable security invoker set search_path='' as $$
 select * from prof_share_private.prof_share_excerpt(p_id)
$$;
revoke all on function public.prof_share_excerpt(uuid) from public,anon,authenticated;
grant execute on function public.prof_share_excerpt(uuid) to anon,authenticated;

-- Atomic Record + Proof + SELF provenance; one record UUID per submit.
-- A unique index fails safely if duplicates exist; inspect rather than deleting them.
create unique index if not exists prof_one_proof_per_record on public.proofs(record_id) where record_id is not null;

create or replace function public.prof_create_record(
 p_id uuid,p_domain public.gieoi_domain,p_type public.record_type,p_body text,
 p_visibility public.record_visibility,p_goal_id uuid,p_team_id uuid,p_media jsonb
) returns uuid language plpgsql security invoker set search_path='' as $$
declare
  v_uid uuid := auth.uid(); v_proof uuid; v_existing public.records%rowtype;
begin
  if v_uid is null or p_id is null or p_domain is null or p_visibility is null
    or p_type is null or p_type not in ('journey','proof')
    or p_body is null or length(p_body)>5000 or p_media is null
    or jsonb_typeof(p_media)<>'array' then
    raise exception 'Invalid record' using errcode='22023';
  end if;
  if jsonb_array_length(p_media)>4 or (length(trim(p_body))=0 and jsonb_array_length(p_media)=0)
    or exists(select 1 from jsonb_array_elements(p_media) x
      where jsonb_typeof(x)<>'object' or x->>'path' is null or x->>'type' is null
      or x->>'type' not in ('image/jpeg','image/png','image/webp','image/gif')
      or split_part(x->>'path','/',1)<>v_uid::text or split_part(x->>'path','/',2)<>p_id::text
      or x->>'path' like '%..%') then
    raise exception 'Invalid media' using errcode='22023';
  end if;
  -- Serialize identical retries; a conflict cannot return another user's record.
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  select * into v_existing from public.records where id=p_id and author_id=v_uid;
  if found then
    if row(v_existing.domain,v_existing.type,v_existing.body,v_existing.visibility,v_existing.goal_id,v_existing.team_id,v_existing.media)
       is distinct from row(p_domain,p_type,p_body,p_visibility,p_goal_id,p_team_id,p_media)
       or (p_type='proof' and not exists(select 1 from public.proofs p join public.proof_provenance pr on pr.proof_id=p.id
           where p.record_id=p_id and p.owner_id=v_uid and pr.kind='self')) then
      raise exception 'Submit ID already used or incomplete' using errcode='23505';
    end if;
    return p_id;
  end if;
  if p_goal_id is not null and not exists(select 1 from public.goals g where g.id=p_goal_id and (g.owner_id=v_uid or (p_team_id is not null and g.team_id=p_team_id))) then
    raise exception 'Goal must belong to the author or linked team' using errcode='42501';
  end if;
  if (p_visibility='team' and p_team_id is null) or (p_team_id is not null and not exists(
    select 1 from public.team_members m where m.team_id=p_team_id and m.user_id=v_uid and m.status='active')) then
    raise exception 'Team unavailable' using errcode='42501';
  end if;
  insert into public.records(id,author_id,domain,type,body,visibility,goal_id,team_id,media)
    values(p_id,v_uid,p_domain,p_type,p_body,p_visibility,p_goal_id,p_team_id,p_media);
  if p_type='proof' then
    insert into public.proofs(owner_id,domain,title,description,record_id,goal_id,team_id,visibility)
      values(v_uid,p_domain,coalesce(nullif(left(trim(p_body),80),''),'Proof'),p_body,p_id,p_goal_id,p_team_id,p_visibility)
      returning id into v_proof;
    insert into public.proof_provenance(proof_id,kind) values(v_proof,'self');
  end if;
  return p_id;
end $$;
revoke all on function public.prof_create_record(uuid,public.gieoi_domain,public.record_type,text,public.record_visibility,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.prof_create_record(uuid,public.gieoi_domain,public.record_type,text,public.record_visibility,uuid,uuid,jsonb) to authenticated;

-- Prevent bypassing atomic creation using a direct insert. Deferred check is
-- evaluated after the RPC inserts its Proof and provenance. Legacy clients
-- which insert separately MUST be retired when this migration is deployed.
create or replace function private.prof_assert_new_proof() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.records r where r.id=new.id and r.type='proof' and not exists(
   select 1 from public.proofs p join public.proof_provenance pr on pr.proof_id=p.id
      where p.record_id=r.id and p.owner_id=r.author_id and p.visibility=r.visibility and pr.kind='self')) then
   raise exception 'Proof record requires companion Proof and SELF provenance' using errcode='23514';
 end if;
 return null;
end $$;
revoke all on function private.prof_assert_new_proof() from public,anon,authenticated;
drop trigger if exists prof_assert_new_proof on public.records;
create constraint trigger prof_assert_new_proof after insert or update on public.records deferrable initially deferred
for each row execute function private.prof_assert_new_proof();

-- A linked proof cannot claim another author's record, change visibility
-- independently, or remain after a record changes its body.
create or replace function private.prof_guard_linked_proof() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' and old.record_id is distinct from new.record_id then
   raise exception 'Proof record link cannot be reassigned' using errcode='42501';
 end if;
 if new.record_id is not null and not exists(select 1 from public.records r
   where r.id=new.record_id and r.author_id=new.owner_id and r.type='proof'
     and r.visibility=new.visibility and r.domain=new.domain and r.body=new.description
     and new.title=coalesce(nullif(left(trim(r.body),80),''),'Proof')) then
   raise exception 'Linked Proof must match Record ownership and scope' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.prof_guard_linked_proof() from public,anon,authenticated;
drop trigger if exists prof_guard_linked_proof on public.proofs;
create trigger prof_guard_linked_proof before insert or update on public.proofs
for each row execute function private.prof_guard_linked_proof();

create or replace function private.prof_guard_record_edit() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if old.domain is distinct from new.domain then raise exception 'Record domain is immutable' using errcode='42501';end if;
 if old.type is distinct from new.type then raise exception 'Record type is immutable' using errcode='42501';end if;
 if row(old.body,old.media,old.domain,old.occurred_at) is distinct from row(new.body,new.media,new.domain,new.occurred_at) and exists(select 1 from public.proofs p join public.proof_provenance pr on pr.proof_id=p.id
     where p.record_id=old.id and pr.verified_at is not null) then
   raise exception 'Verified evidence cannot be edited in place' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.prof_guard_record_edit() from public,anon,authenticated;
drop trigger if exists prof_guard_record_edit on public.records;
create trigger prof_guard_record_edit before update on public.records for each row execute function private.prof_guard_record_edit();

create or replace function private.prof_sync_linked_proof() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 update public.proofs p set
   visibility=new.visibility,
   goal_id=new.goal_id,
   team_id=new.team_id,
   title=case when new.body is distinct from old.body then coalesce(nullif(left(trim(new.body),80),''),'Proof') else p.title end,
   description=case when new.body is distinct from old.body then new.body else p.description end
 where p.record_id=new.id and p.owner_id=new.author_id;
 return new;
end $$;
revoke all on function private.prof_sync_linked_proof() from public,anon,authenticated;
drop trigger if exists prof_sync_linked_proof on public.records;
create trigger prof_sync_linked_proof after update of body,visibility,goal_id,team_id on public.records
for each row execute function private.prof_sync_linked_proof();

-- Server-owned creation timestamps; user-supplied historic occurrence time is
-- separate from the actual creation time used for activation and retention.
create or replace function private.prof_guard_created_at() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('authenticated','anon') then
   if tg_op='INSERT' then new.created_at=now();
   else new.created_at=old.created_at; end if;
 end if;
 return new;
end $$;
revoke all on function private.prof_guard_created_at() from public,anon,authenticated;
drop trigger if exists prof_guard_created_at on public.goals;
create trigger prof_guard_created_at before insert or update on public.goals
for each row execute function private.prof_guard_created_at();
drop trigger if exists prof_guard_created_at on public.records;
create trigger prof_guard_created_at before insert or update on public.records
for each row execute function private.prof_guard_created_at();

-- Prevent a standalone direct delete of a linked Proof or its SELF
-- provenance while its source record still exists. Cascaded record
-- deletion succeeds because checks are deferred until transaction end.
create or replace function private.prof_assert_linked_proof_kept() returns trigger
language plpgsql security invoker set search_path='' as $$
declare v_record uuid;
begin
 if tg_table_name='proofs' then v_record=old.record_id;
 else select p.record_id into v_record from public.proofs p where p.id=old.proof_id;
 end if;
 if v_record is not null and exists(select 1 from public.records r where r.id=v_record and r.type='proof' and not exists(
   select 1 from public.proofs p join public.proof_provenance pr on pr.proof_id=p.id
   where p.record_id=r.id and p.owner_id=r.author_id and p.visibility=r.visibility and pr.kind='self')) then
   raise exception 'Remove the linked record rather than only its required Proof' using errcode='23514';
 end if;
 return null;
end $$;
revoke all on function private.prof_assert_linked_proof_kept() from public,anon,authenticated;
drop trigger if exists prof_assert_linked_proof_kept on public.proofs;
create constraint trigger prof_assert_linked_proof_kept after delete on public.proofs deferrable initially deferred
for each row execute function private.prof_assert_linked_proof_kept();
drop trigger if exists prof_assert_provenance_kept on public.proof_provenance;
create constraint trigger prof_assert_provenance_kept after delete or update on public.proof_provenance deferrable initially deferred
for each row execute function private.prof_assert_linked_proof_kept();

-- Minimal first-party retention telemetry: one member/day, no body, email,
-- IP, device identifiers or third-party SDK. Day is server-computed (KST).
create table if not exists public.prof_beta_daily_activity (
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 visit_day date not null default ((now() at time zone 'Asia/Seoul')::date),
 primary key(user_id,visit_day)
);
alter table public.prof_beta_daily_activity enable row level security;
revoke all on public.prof_beta_daily_activity from public,anon,authenticated;
grant insert(user_id) on public.prof_beta_daily_activity to authenticated;
grant select on public.prof_beta_daily_activity to authenticated;
drop policy if exists prof_daily_insert on public.prof_beta_daily_activity;
create policy prof_daily_insert on public.prof_beta_daily_activity for insert to authenticated
with check (user_id=(select auth.uid()) and visit_day=(now() at time zone 'Asia/Seoul')::date);
drop policy if exists prof_daily_select on public.prof_beta_daily_activity;
create policy prof_daily_select on public.prof_beta_daily_activity for select to authenticated using (user_id=(select auth.uid()));
create or replace function public.prof_mark_beta_active() returns void
language sql security invoker set search_path='' as $$
 insert into public.prof_beta_daily_activity(user_id) values(auth.uid()) on conflict do nothing
$$;
revoke all on function public.prof_mark_beta_active() from public,anon,authenticated;
grant execute on function public.prof_mark_beta_active() to authenticated;

-- Return computed signals only for the signed-in user. Self-published records
-- count as activity, not independent identity/achievement verification.
create or replace function public.prof_my_activity_signals()
returns table(evidence_count integer,verified_evidence_count integer,active_weeks_12 integer,team_continuity_months integer)
language sql stable security invoker set search_path='' as $$
 select
   (select count(*)::int from public.proofs p where p.owner_id=auth.uid()),
   (select count(*)::int from public.proofs p where p.owner_id=auth.uid() and exists
     (select 1 from public.proof_provenance pr where pr.proof_id=p.id and pr.kind in ('connected','team_confirmed','organization_verified') and pr.verified_at is not null)),
   (select count(distinct date_trunc('week',r.created_at at time zone 'Asia/Seoul'))::int from public.records r where r.author_id=auth.uid()
      and r.created_at>=((date_trunc('week',now() at time zone 'Asia/Seoul')-interval '11 weeks') at time zone 'Asia/Seoul') and r.created_at<=now()),
   0::int
 where auth.uid() is not null
$$;
revoke all on function public.prof_my_activity_signals() from public,anon,authenticated;
grant execute on function public.prof_my_activity_signals() to authenticated;

-- Server validation applies to direct REST writes as well as the RPC.
create or replace function private.prof_guard_record_input() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if current_user not in ('authenticated','anon') then return new; end if;
 if tg_op='INSERT' or row(new.body,new.media) is distinct from row(old.body,old.media) then
   if length(new.body)>5000 or jsonb_typeof(new.media)<>'array' then
     raise exception 'Invalid record content' using errcode='22023';
   end if;
   if jsonb_array_length(new.media)>4 or (length(trim(new.body))=0 and jsonb_array_length(new.media)=0)
   or exists(select 1 from jsonb_array_elements(new.media) x
     where jsonb_typeof(x)<>'object' or x->>'path' is null or x->>'type' is null
     or x->>'type' not in ('image/jpeg','image/png','image/webp','image/gif')
     or split_part(x->>'path','/',1)<>new.author_id::text
     or split_part(x->>'path','/',2)<>new.id::text
     or split_part(x->>'path','/',3) !~ '^[a-zA-Z0-9_-]+[.](jpg|jpeg|png|webp|gif)$'
     or array_length(string_to_array(x->>'path','/'),1)<>3
     or not exists(select 1 from storage.objects o where o.bucket_id='record-media' and o.name=x->>'path'))
   then raise exception 'Invalid or missing record media' using errcode='22023';end if;
 end if;
 if tg_op='INSERT' or row(new.goal_id,new.team_id,new.visibility) is distinct from row(old.goal_id,old.team_id,old.visibility) then
  if new.visibility='team' and new.team_id is null then raise exception 'Team required' using errcode='22023';end if;
  if new.goal_id is not null and not exists(select 1 from public.goals g where g.id=new.goal_id
     and (g.owner_id=new.author_id or (new.team_id is not null and g.team_id=new.team_id))) then
     raise exception 'Goal must belong to the author or linked team' using errcode='42501';end if;
 end if;
 return new;
end $$;
revoke all on function private.prof_guard_record_input() from public,anon,authenticated;
drop trigger if exists prof_guard_record_input on public.records;
create trigger prof_guard_record_input before insert or update on public.records
for each row execute function private.prof_guard_record_input();

-- Guard the proof itself: a verified standalone proof must not retain a badge
-- when its content changes, and a linked proof must mirror its source.
create or replace function private.prof_guard_verified_proof() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('authenticated','anon') and
 row(old.title,old.description,old.domain,old.happened_at,old.owner_id) is distinct from
 row(new.title,new.description,new.domain,new.happened_at,new.owner_id) and
 exists(select 1 from public.proof_provenance p where p.proof_id=old.id and p.verified_at is not null)
 then raise exception 'Verified proof content is immutable' using errcode='42501';end if;
 return new;
end $$;
revoke all on function private.prof_guard_verified_proof() from public,anon,authenticated;
drop trigger if exists prof_guard_verified_proof on public.proofs;
create trigger prof_guard_verified_proof before update on public.proofs for each row execute function private.prof_guard_verified_proof();

-- A visible record does not grant access to other files in its upload folder.
-- An author may remove an unreferenced upload (or delete the record first).
drop policy if exists prof_record_media_exact_read on storage.objects;
create policy prof_record_media_exact_read on storage.objects as restrictive for select to authenticated,anon
using (bucket_id<>'record-media' or split_part(name,'/',1)=(select auth.uid())::text
 or exists(select 1 from public.records r where r.author_id::text=split_part(objects.name,'/',1)
 and r.id::text=split_part(objects.name,'/',2) and r.media @> jsonb_build_array(jsonb_build_object('path',objects.name))));
drop policy if exists prof_record_media_no_referenced_delete on storage.objects;
create policy prof_record_media_no_referenced_delete on storage.objects as restrictive for delete to authenticated,anon
using (bucket_id<>'record-media' or not exists(select 1 from public.records r
 where r.author_id=(select auth.uid()) and r.id::text=split_part(objects.name,'/',2)
 and r.media @> jsonb_build_array(jsonb_build_object('path',objects.name))));

-- Pending and processing both represent open requests; fail on conflicts,
-- rather than silently discarding a real request.
create unique index if not exists prof_deletion_one_open on public.account_deletion_requests(user_id)
where status in ('pending','processing');

-- Check the final linked scope after FK SET NULL cascades and record updates.
-- No proof may drift to a different Goal or TEAM via a direct REST mutation.
create or replace function private.prof_assert_linked_scope() returns trigger
language plpgsql security invoker set search_path='' as $$
declare v_record uuid;
begin
 if tg_table_name='proofs' then v_record=new.record_id;else v_record=new.id;end if;
 if v_record is not null and exists(select 1 from public.proofs p join public.records r on r.id=p.record_id
   where r.id=v_record and (r.goal_id is distinct from p.goal_id or r.team_id is distinct from p.team_id))
 then raise exception 'Linked Proof scope must match its Record' using errcode='23514';end if;
 return null;
end $$;
revoke all on function private.prof_assert_linked_scope() from public,anon,authenticated;
drop trigger if exists prof_assert_linked_scope on public.proofs;
create constraint trigger prof_assert_linked_scope after insert or update on public.proofs
deferrable initially deferred for each row execute function private.prof_assert_linked_scope();
drop trigger if exists prof_assert_linked_scope on public.records;
create constraint trigger prof_assert_linked_scope after insert or update on public.records
deferrable initially deferred for each row execute function private.prof_assert_linked_scope();

-- Match UI privacy defaults even for direct API inserts.
alter table public.goals alter column visibility set default 'private';
alter table public.records alter column visibility set default 'private';
alter table public.proofs alter column visibility set default 'private';
create or replace function private.prof_guard_goal_input() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('authenticated','anon') and
 (tg_op='INSERT' or row(new.title,new.why) is distinct from row(old.title,old.why)) then
  if length(trim(new.title))=0 or length(new.title)>120 or length(new.why)>2000 then
    raise exception 'Invalid goal content' using errcode='22023';end if;
 end if;
 return new;
end $$;
revoke all on function private.prof_guard_goal_input() from public,anon,authenticated;
drop trigger if exists prof_guard_goal_input on public.goals;
create trigger prof_guard_goal_input before insert or update on public.goals
for each row execute function private.prof_guard_goal_input();
commit;
