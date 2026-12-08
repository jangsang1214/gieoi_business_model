-- DISPOSABLE CI fixture (production metadata subset; NOT a production migration).
-- RLS predicates are copied from the audited catalog. Block checking is a stub;
-- full Supabase Auth, Storage, notifications and full schema still require staging QA.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema private;
grant usage on schema public,auth,private to anon,authenticated;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant execute on function auth.uid() to anon,authenticated;
create function private.gieoi_is_blocked(uuid) returns boolean language sql stable as $$ select false $$;
grant execute on function private.gieoi_is_blocked(uuid) to anon,authenticated;
create type public.gieoi_domain as enum ('business','workout','create','study','career','lifestyle');
create type public.conversation_kind as enum ('dm','team','request','scout');
create type public.record_type as enum ('life','journey','proof','thought');
create type public.record_visibility as enum ('public','followers','team','private');
create type public.proof_provenance_kind as enum ('self','evidence','connected','team_confirmed','organization_verified');
create type public.team_member_status as enum ('active','left');
create type public.opportunity_kind as enum ('project','job','competition','collaboration','research','investment');
create type public.opportunity_status as enum ('open','closed');
create table public.teams(id uuid primary key,owner_id uuid,discoverable boolean default true);
create table public.follows(follower_id uuid,following_id uuid);
grant select on public.teams,public.follows to authenticated;
create table public.profiles(id uuid not null,
handle text,
display_name text default ''::text not null,
headline text default ''::text not null,
bio text default ''::text not null,
avatar_url text,
primary_domains public.gieoi_domain[] default '{}'::gieoi_domain[] not null,
open_to text[] default '{}'::text[] not null,
discoverable boolean default true not null,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null,
affiliation_name text,
affiliation_role text,
affiliation_visible boolean default true not null);
create table public.team_members(team_id uuid not null,
user_id uuid not null,
role_name text default 'Member'::text not null,
status public.team_member_status default 'active'::team_member_status not null,
joined_at timestamp with time zone,
left_at timestamp with time zone);
create table public.goals(id uuid default gen_random_uuid() not null,
owner_id uuid not null,
domain public.gieoi_domain not null,
title text not null,
why text default ''::text not null,
target_date date,
visibility public.record_visibility default 'public'::record_visibility not null,
status text default 'active'::text not null,
current_stage text,
created_at timestamp with time zone default now() not null,
completed_at timestamp with time zone,
team_id uuid);
create table public.records(id uuid default gen_random_uuid() not null,
author_id uuid not null,
domain public.gieoi_domain not null,
type public.record_type not null,
body text default ''::text not null,
media jsonb default '[]'::jsonb not null,
visibility public.record_visibility default 'public'::record_visibility not null,
goal_id uuid,
team_id uuid,
occurred_at timestamp with time zone default now() not null,
created_at timestamp with time zone default now() not null);
create table public.proofs(id uuid default gen_random_uuid() not null,
owner_id uuid not null,
domain public.gieoi_domain not null,
title text not null,
description text default ''::text not null,
goal_id uuid,
team_id uuid,
record_id uuid,
visibility public.record_visibility default 'public'::record_visibility not null,
happened_at timestamp with time zone default now() not null,
created_at timestamp with time zone default now() not null);
create table public.proof_provenance(id uuid default gen_random_uuid() not null,
proof_id uuid not null,
kind public.proof_provenance_kind not null,
provider text,
evidence_url text,
external_ref text,
attested_by uuid,
organization_name text,
verified_at timestamp with time zone,
metadata jsonb default '{}'::jsonb not null,
created_at timestamp with time zone default now() not null);
create table public.conversations(id uuid default gen_random_uuid() not null,
kind public.conversation_kind not null,
participant_ids uuid[] not null,
team_id uuid,
created_by uuid not null,
title text,
created_at timestamp with time zone default now() not null,
last_message_at timestamp with time zone);
create table public.messages(id uuid default gen_random_uuid() not null,
conversation_id uuid not null,
sender_id uuid not null,
body text default ''::text not null,
message_type text default 'text'::text not null,
payload jsonb default '{}'::jsonb not null,
created_at timestamp with time zone default now() not null);
create table public.opportunities(id uuid default gen_random_uuid() not null,
organization_name text not null,
created_by uuid not null,
kind public.opportunity_kind not null,
domain public.gieoi_domain not null,
title text not null,
description text default ''::text not null,
desired_future_tags text[] default '{}'::text[] not null,
required_skills text[] default '{}'::text[] not null,
desired_stage text,
minimum_verified_proofs integer default 0 not null,
minimum_team_months integer default 0 not null,
status public.opportunity_status default 'open'::opportunity_status not null,
verified_organization boolean default false not null,
created_at timestamp with time zone default now() not null);
create table public.direction_profiles(user_id uuid not null,
future_tags text[] default '{}'::text[] not null,
skill_tags text[] default '{}'::text[] not null,
desired_complements text[] default '{}'::text[] not null,
preferred_domains public.gieoi_domain[] default '{}'::gieoi_domain[] not null,
weekly_commitment_hours integer,
stage text,
evidence_count integer default 0 not null,
verified_evidence_count integer default 0 not null,
active_weeks_12 integer default 0 not null,
team_continuity_months integer default 0 not null,
launches_count integer default 0 not null,
open_to_opportunity boolean default false not null,
updated_at timestamp with time zone default now() not null);
alter table public.goals add constraint goals_pkey PRIMARY KEY (id);
alter table public.records add constraint records_pkey PRIMARY KEY (id);
alter table public.proofs add constraint proofs_pkey PRIMARY KEY (id);
alter table public.proof_provenance add constraint proof_provenance_pkey PRIMARY KEY (id);
alter table public.direction_profiles add constraint direction_profiles_pkey PRIMARY KEY (user_id);
alter table public.opportunities add constraint opportunities_pkey PRIMARY KEY (id);
alter table public.conversations add constraint conversations_pkey PRIMARY KEY (id);
alter table public.profiles add primary key(id);
alter table public.team_members add primary key(team_id,user_id);
alter table public.messages add primary key(id);
alter table public.goals add constraint goals_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.goals add constraint goals_status_check CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text, 'paused'::text, 'archived'::text])));
alter table public.goals add constraint goals_team_id_fkey FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL;
alter table public.records add constraint records_author_id_fkey FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.records add constraint records_goal_id_fkey FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE SET NULL;
alter table public.records add constraint records_team_id_fkey FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL;
alter table public.proofs add constraint proofs_goal_id_fkey FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE SET NULL;
alter table public.proofs add constraint proofs_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.proofs add constraint proofs_record_id_fkey FOREIGN KEY (record_id) REFERENCES records(id) ON DELETE CASCADE;
alter table public.proofs add constraint proofs_team_id_fkey FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL;
alter table public.proof_provenance add constraint proof_provenance_attested_by_fkey FOREIGN KEY (attested_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.proof_provenance add constraint proof_provenance_proof_id_fkey FOREIGN KEY (proof_id) REFERENCES proofs(id) ON DELETE CASCADE;
alter table public.proof_provenance add constraint self_attested_not_verified CHECK (((kind <> ALL (ARRAY['self'::proof_provenance_kind, 'evidence'::proof_provenance_kind])) OR (verified_at IS NULL)));
alter table public.direction_profiles add constraint direction_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.opportunities add constraint opportunities_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE RESTRICT;
alter table public.conversations add constraint conversations_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.conversations add constraint conversations_participants_nonempty CHECK ((cardinality(participant_ids) >= 1));
alter table public.conversations add constraint conversations_team_id_fkey FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE;
alter table public.profiles enable row level security;
grant select,insert,update,delete on public.profiles to authenticated;
alter table public.team_members enable row level security;
grant select,insert,update,delete on public.team_members to authenticated;
alter table public.goals enable row level security;
grant select,insert,update,delete on public.goals to authenticated;
alter table public.records enable row level security;
grant select,insert,update,delete on public.records to authenticated;
alter table public.proofs enable row level security;
grant select,insert,update,delete on public.proofs to authenticated;
alter table public.proof_provenance enable row level security;
grant select,insert,update,delete on public.proof_provenance to authenticated;
alter table public.conversations enable row level security;
grant select,insert,update,delete on public.conversations to authenticated;
alter table public.messages enable row level security;
grant select,insert,update,delete on public.messages to authenticated;
alter table public.opportunities enable row level security;
grant select,insert,update,delete on public.opportunities to authenticated;
alter table public.direction_profiles enable row level security;
grant select,insert,update,delete on public.direction_profiles to authenticated;
create policy profile_fixture_select on public.profiles for select to authenticated using (true);
create policy conversations_creator_insert on public.conversations as permissive for insert to authenticated with check (((created_by = ( SELECT auth.uid() AS uid)) AND (( SELECT auth.uid() AS uid) = ANY (participant_ids)) AND ((kind = 'team'::conversation_kind) OR (NOT (EXISTS ( SELECT 1
   FROM unnest(conversations.participant_ids) p(p)
  WHERE private.gieoi_is_blocked(p.p)))))));
create policy conversations_creator_update on public.conversations as permissive for update to authenticated using ((created_by = ( SELECT auth.uid() AS uid))) with check (((created_by = ( SELECT auth.uid() AS uid)) AND (( SELECT auth.uid() AS uid) = ANY (participant_ids)) AND ((kind = 'team'::conversation_kind) OR (NOT (EXISTS ( SELECT 1
   FROM unnest(conversations.participant_ids) p(p)
  WHERE private.gieoi_is_blocked(p.p)))))));
create policy conversations_participants_select on public.conversations as permissive for select to authenticated using (((( SELECT auth.uid() AS uid) = ANY (participant_ids)) AND ((kind = 'team'::conversation_kind) OR (NOT (EXISTS ( SELECT 1
   FROM unnest(conversations.participant_ids) p(p)
  WHERE private.gieoi_is_blocked(p.p)))))));
create policy direction_self_insert on public.direction_profiles as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy direction_self_select on public.direction_profiles as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy direction_self_update on public.direction_profiles as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy goals_delete_owner on public.goals as permissive for delete to authenticated using ((owner_id = ( SELECT auth.uid() AS uid)));
create policy goals_insert_owner on public.goals as permissive for insert to authenticated with check (((owner_id = ( SELECT auth.uid() AS uid)) AND ((team_id IS NULL) OR (EXISTS ( SELECT 1
   FROM team_members tm
  WHERE ((tm.team_id = goals.team_id) AND (tm.user_id = ( SELECT auth.uid() AS uid)) AND (tm.status = 'active'::team_member_status)))))));
create policy goals_public_or_owner on public.goals as permissive for select to authenticated using (((owner_id = ( SELECT auth.uid() AS uid)) OR ((visibility = 'public'::record_visibility) AND (NOT private.gieoi_is_blocked(owner_id)) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = goals.owner_id) AND (p.discoverable = true)))))));
create policy goals_update_owner on public.goals as permissive for update to authenticated using ((owner_id = ( SELECT auth.uid() AS uid))) with check (((owner_id = ( SELECT auth.uid() AS uid)) AND ((team_id IS NULL) OR (EXISTS ( SELECT 1
   FROM team_members tm
  WHERE ((tm.team_id = goals.team_id) AND (tm.user_id = ( SELECT auth.uid() AS uid)) AND (tm.status = 'active'::team_member_status)))))));
create policy messages_participant_insert on public.messages as permissive for insert to authenticated with check (((sender_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.id = messages.conversation_id) AND (( SELECT auth.uid() AS uid) = ANY (c.participant_ids)))))));
create policy messages_participants_select on public.messages as permissive for select to authenticated using ((EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.id = messages.conversation_id) AND (( SELECT auth.uid() AS uid) = ANY (c.participant_ids))))));
create policy opportunities_insert_creator on public.opportunities as permissive for insert to authenticated with check ((created_by = ( SELECT auth.uid() AS uid)));
create policy opportunities_open_or_creator on public.opportunities as permissive for select to anon,authenticated using (((status = 'open'::opportunity_status) OR (created_by = ( SELECT auth.uid() AS uid))));
create policy opportunities_update_creator on public.opportunities as permissive for update to authenticated using ((created_by = ( SELECT auth.uid() AS uid))) with check ((created_by = ( SELECT auth.uid() AS uid)));
create policy provenance_delete_owner_self_evidence on public.proof_provenance as permissive for delete to authenticated using (((kind = ANY (ARRAY['self'::proof_provenance_kind, 'evidence'::proof_provenance_kind])) AND (EXISTS ( SELECT 1
   FROM proofs p
  WHERE ((p.id = proof_provenance.proof_id) AND (p.owner_id = ( SELECT auth.uid() AS uid)))))));
create policy provenance_insert_self_or_evidence on public.proof_provenance as permissive for insert to authenticated with check (((kind = ANY (ARRAY['self'::proof_provenance_kind, 'evidence'::proof_provenance_kind])) AND (EXISTS ( SELECT 1
   FROM proofs p
  WHERE ((p.id = proof_provenance.proof_id) AND (p.owner_id = ( SELECT auth.uid() AS uid)))))));
create policy provenance_update_owner_self_evidence on public.proof_provenance as permissive for update to authenticated using (((kind = ANY (ARRAY['self'::proof_provenance_kind, 'evidence'::proof_provenance_kind])) AND (EXISTS ( SELECT 1
   FROM proofs p
  WHERE ((p.id = proof_provenance.proof_id) AND (p.owner_id = ( SELECT auth.uid() AS uid))))))) with check (((kind = ANY (ARRAY['self'::proof_provenance_kind, 'evidence'::proof_provenance_kind])) AND (EXISTS ( SELECT 1
   FROM proofs p
  WHERE ((p.id = proof_provenance.proof_id) AND (p.owner_id = ( SELECT auth.uid() AS uid)))))));
create policy provenance_visible_with_proof on public.proof_provenance as permissive for select to anon,authenticated using ((EXISTS ( SELECT 1
   FROM proofs p
  WHERE ((p.id = proof_provenance.proof_id) AND ((p.visibility = 'public'::record_visibility) OR (p.owner_id = ( SELECT auth.uid() AS uid)) OR ((p.visibility = 'team'::record_visibility) AND (p.team_id IS NOT NULL) AND (EXISTS ( SELECT 1
           FROM team_members tm
          WHERE ((tm.team_id = p.team_id) AND (tm.user_id = ( SELECT auth.uid() AS uid)) AND (tm.status = 'active'::team_member_status))))))))));
create policy proofs_delete_owner on public.proofs as permissive for delete to authenticated using ((owner_id = ( SELECT auth.uid() AS uid)));
create policy proofs_insert_owner on public.proofs as permissive for insert to authenticated with check (((owner_id = ( SELECT auth.uid() AS uid)) AND ((team_id IS NULL) OR (EXISTS ( SELECT 1
   FROM team_members tm
  WHERE ((tm.team_id = proofs.team_id) AND (tm.user_id = ( SELECT auth.uid() AS uid)) AND (tm.status = 'active'::team_member_status)))))));
create policy proofs_update_owner on public.proofs as permissive for update to authenticated using ((owner_id = ( SELECT auth.uid() AS uid))) with check (((owner_id = ( SELECT auth.uid() AS uid)) AND ((team_id IS NULL) OR (EXISTS ( SELECT 1
   FROM team_members tm
  WHERE ((tm.team_id = proofs.team_id) AND (tm.user_id = ( SELECT auth.uid() AS uid)) AND (tm.status = 'active'::team_member_status)))))));
create policy proofs_visible on public.proofs as permissive for select to authenticated using (((owner_id = ( SELECT auth.uid() AS uid)) OR ((NOT private.gieoi_is_blocked(owner_id)) AND (((visibility = 'public'::record_visibility) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = proofs.owner_id) AND (p.discoverable = true))))) OR ((visibility = 'followers'::record_visibility) AND (EXISTS ( SELECT 1
   FROM follows f
  WHERE ((f.following_id = proofs.owner_id) AND (f.follower_id = ( SELECT auth.uid() AS uid)))))) OR ((visibility = 'team'::record_visibility) AND (team_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM team_members m
  WHERE ((m.team_id = proofs.team_id) AND (m.user_id = ( SELECT auth.uid() AS uid)) AND (m.status = 'active'::team_member_status)))))))));
create policy records_delete_author on public.records as permissive for delete to authenticated using ((author_id = ( SELECT auth.uid() AS uid)));
create policy records_insert_author on public.records as permissive for insert to authenticated with check (((author_id = ( SELECT auth.uid() AS uid)) AND ((team_id IS NULL) OR (EXISTS ( SELECT 1
   FROM team_members tm
  WHERE ((tm.team_id = records.team_id) AND (tm.user_id = ( SELECT auth.uid() AS uid)) AND (tm.status = 'active'::team_member_status)))))));
create policy records_update_author on public.records as permissive for update to authenticated using ((author_id = ( SELECT auth.uid() AS uid))) with check (((author_id = ( SELECT auth.uid() AS uid)) AND ((team_id IS NULL) OR (EXISTS ( SELECT 1
   FROM team_members tm
  WHERE ((tm.team_id = records.team_id) AND (tm.user_id = ( SELECT auth.uid() AS uid)) AND (tm.status = 'active'::team_member_status)))))));
create policy records_visible on public.records as permissive for select to authenticated using (((author_id = ( SELECT auth.uid() AS uid)) OR ((NOT private.gieoi_is_blocked(author_id)) AND (((visibility = 'public'::record_visibility) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = records.author_id) AND (p.discoverable = true))))) OR ((visibility = 'followers'::record_visibility) AND (EXISTS ( SELECT 1
   FROM follows f
  WHERE ((f.following_id = records.author_id) AND (f.follower_id = ( SELECT auth.uid() AS uid)))))) OR ((visibility = 'team'::record_visibility) AND (team_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM team_members m
  WHERE ((m.team_id = records.team_id) AND (m.user_id = ( SELECT auth.uid() AS uid)) AND (m.status = 'active'::team_member_status)))))))));
create policy team_members_delete_by_owner on public.team_members as permissive for delete to authenticated using (((EXISTS ( SELECT 1
   FROM teams t
  WHERE ((t.id = team_members.team_id) AND (t.owner_id = ( SELECT auth.uid() AS uid))))) OR (user_id = ( SELECT auth.uid() AS uid))));
create policy team_members_insert_by_owner on public.team_members as permissive for insert to authenticated with check ((EXISTS ( SELECT 1
   FROM teams t
  WHERE ((t.id = team_members.team_id) AND (t.owner_id = ( SELECT auth.uid() AS uid))))));
create policy team_members_update_owner on public.team_members as permissive for update to authenticated using ((EXISTS ( SELECT 1
   FROM teams t
  WHERE ((t.id = team_members.team_id) AND (t.owner_id = ( SELECT auth.uid() AS uid)))))) with check ((EXISTS ( SELECT 1
   FROM teams t
  WHERE ((t.id = team_members.team_id) AND (t.owner_id = ( SELECT auth.uid() AS uid))))));
create policy team_members_visible on public.team_members as permissive for select to anon,authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM teams t
  WHERE ((t.id = team_members.team_id) AND (t.discoverable = true))))));
create policy team_members_visible_owner on public.team_members as permissive for select to authenticated using ((EXISTS ( SELECT 1
   FROM teams t
  WHERE ((t.id = team_members.team_id) AND (t.owner_id = ( SELECT auth.uid() AS uid))))));
insert into auth.users(id,email_confirmed_at) values ('00000000-0000-4000-8000-000000000001',now()),('00000000-0000-4000-8000-000000000002',now()),('00000000-0000-4000-8000-000000000003',now());
insert into public.profiles(id,display_name) select id,'Fixture' from auth.users;
insert into public.teams values('00000000-0000-4000-8000-000000000099','00000000-0000-4000-8000-000000000001',true);
insert into public.team_members(team_id,user_id,status) select '00000000-0000-4000-8000-000000000099',id,'active' from auth.users where id<>'00000000-0000-4000-8000-000000000003';

-- Minimal SQL-only storage catalog/policy fixture, not the real Storage API.
create schema storage;
grant usage on schema storage to anon,authenticated;
create table storage.objects(id uuid default gen_random_uuid() primary key,bucket_id text not null,name text not null,unique(bucket_id,name));
alter table storage.objects enable row level security;
grant select,insert,delete on storage.objects to authenticated;
create policy fixture_upload on storage.objects for insert to authenticated with check(bucket_id='record-media' and split_part(name,'/',1)=auth.uid()::text);
create policy fixture_read on storage.objects for select to authenticated using(bucket_id='record-media' and (split_part(name,'/',1)=auth.uid()::text or exists(select 1 from public.records r where r.author_id::text=split_part(objects.name,'/',1) and r.id::text=split_part(objects.name,'/',2))));
create policy fixture_delete on storage.objects for delete to authenticated using(bucket_id='record-media' and split_part(name,'/',1)=auth.uid()::text);
-- prof. account deletion request intake.
-- This does NOT perform deletion. Human-reviewed processing is required because
-- TEAM/opportunity/outcome rows can reference other users or be ON DELETE RESTRICT.
-- Only an authenticated user may submit/read their own request. No client can
-- update status or remove a request.
create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','processing','completed','rejected')),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create unique index if not exists account_deletion_requests_one_pending
  on public.account_deletion_requests(user_id)
  where status = 'pending';
alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from public, anon, authenticated;
grant select on public.account_deletion_requests to authenticated;
grant insert (user_id) on public.account_deletion_requests to authenticated;
create policy account_deletion_requests_read_own
  on public.account_deletion_requests
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy account_deletion_requests_request_own
  on public.account_deletion_requests
  for insert to authenticated
  with check (user_id = (select auth.uid())
              and status = 'pending'
              and processed_at is null);
