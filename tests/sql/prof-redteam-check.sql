-- Run only after the disposable CI fixture and hardening SQL, never on production.
\set ON_ERROR_STOP on
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
insert into public.conversations(id,kind,participant_ids,created_by) values
('00000000-0000-4000-8000-000000000010','dm',array['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002']::uuid[],auth.uid());
insert into public.messages(conversation_id,sender_id,body) values('00000000-0000-4000-8000-000000000010',auth.uid(),'fixture');
do $$ begin
 begin
   update public.conversations set participant_ids=array[auth.uid(),'00000000-0000-4000-8000-000000000003'::uuid] where id='00000000-0000-4000-8000-000000000010';
   raise exception 'FAIL: membership altered';
 exception when insufficient_privilege then null; end;
 begin
   insert into public.conversations(kind,participant_ids,created_by) values('request',array[auth.uid(),auth.uid()],auth.uid());
   raise exception 'FAIL: malformed private conversation';
 exception when invalid_parameter_value then null; end;
 begin
   insert into public.conversations(kind,participant_ids,created_by,team_id) values('team',array[auth.uid(),'00000000-0000-4000-8000-000000000003'::uuid],auth.uid(),'00000000-0000-4000-8000-000000000099');
   raise exception 'FAIL: outsider added to team';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$ begin if (select count(*) from public.messages)<>1 then raise exception 'FAIL: original DM participant denied';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$ begin if exists(select 1 from public.messages) then raise exception 'FAIL: outsider reads messages';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
insert into public.opportunities(id,organization_name,created_by,kind,domain,title) values('00000000-0000-4000-8000-000000000020','fixture',auth.uid(),'project','business','fixture');
insert into public.direction_profiles(user_id,stage) values(auth.uid(),'fixture');
do $$ begin
 begin
   update public.opportunities set verified_organization=true where id='00000000-0000-4000-8000-000000000020';
   raise exception 'FAIL: self-issued organization verification';
 exception when insufficient_privilege then null;end;
 begin
   insert into public.opportunities(organization_name,created_by,kind,domain,title,verified_organization) values('fixture',auth.uid(),'project','business','fixture',true);
   raise exception 'FAIL: self-issued verification on insert';
 exception when insufficient_privilege then null;end;
 begin
   update public.direction_profiles set verified_evidence_count=999 where user_id=auth.uid();
   raise exception 'FAIL: self-reported verified count';
 exception when insufficient_privilege then null;end;
end $$;
update public.direction_profiles set stage='updated' where user_id=auth.uid();
insert into public.goals(id,owner_id,domain,title,visibility) values('00000000-0000-4000-8000-000000000030',auth.uid(),'business','fixture goal','private');
select public.prof_create_record('00000000-0000-4000-8000-000000000040','business','proof','an opt-in fixture','private','00000000-0000-4000-8000-000000000030',null,'[]');
select public.prof_create_record('00000000-0000-4000-8000-000000000040','business','proof','an opt-in fixture','private','00000000-0000-4000-8000-000000000030',null,'[]');
do $$ begin
 if (select count(*) from public.records)<>1 or (select count(*) from public.proofs)<>1 or (select count(*) from public.proof_provenance)<>1 then raise exception 'FAIL: atomic/idempotent creation';end if;
 if (select verified_evidence_count from public.prof_my_activity_signals())<>0 or (select evidence_count from public.prof_my_activity_signals())<>1 then raise exception 'FAIL: self evidence marked verified';end if;
 begin
  insert into public.records(id,author_id,domain,type,body,visibility) values('00000000-0000-4000-8000-000000000041',auth.uid(),'business','proof','orphan','private');
  set constraints all immediate;
  raise exception 'FAIL: standalone proof record allowed';
 exception when check_violation then null; end;
 if exists(select 1 from public.records where id='00000000-0000-4000-8000-000000000041') then raise exception 'FAIL: rollback';end if;
end $$;
do $$ begin
 begin
  delete from public.proofs where record_id='00000000-0000-4000-8000-000000000040';
  set constraints all immediate;
  raise exception 'FAIL: orphaned record by deleting proof';
 exception when check_violation then null;end;
 begin
  delete from public.proof_provenance where proof_id=(select id from public.proofs where record_id='00000000-0000-4000-8000-000000000040');
  set constraints all immediate;
  raise exception 'FAIL: removed required provenance';
 exception when check_violation then null;end;
 update public.records set created_at='2000-01-01' where id='00000000-0000-4000-8000-000000000040';
 if (select created_at from public.records where id='00000000-0000-4000-8000-000000000040')<'2020-01-01' then raise exception 'FAIL: backdated metric';end if;
end $$;
select public.prof_mark_beta_active();
select public.prof_mark_beta_active();
do $$ begin if (select count(*) from public.prof_beta_daily_activity)<>1 then raise exception 'FAIL: visit not deduplicated';end if;end $$;
update public.records set external_share_enabled=true where id='00000000-0000-4000-8000-000000000040';
reset role;
set role anon; select set_config('request.jwt.claim.sub','',false);
do $$ begin if exists(select 1 from public.prof_share_excerpt('00000000-0000-4000-8000-000000000040')) then raise exception 'FAIL: private shared';end if;end $$;
reset role; set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
update public.records set visibility='public',external_share_enabled=true where id='00000000-0000-4000-8000-000000000040';
reset role;set role anon; select set_config('request.jwt.claim.sub','',false);
do $$ begin if (select count(*) from public.prof_share_excerpt('00000000-0000-4000-8000-000000000040'))<>1 then raise exception 'FAIL: opt-in unavailable';end if;end $$;
reset role;set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
update public.records set body='updated' where id='00000000-0000-4000-8000-000000000040';
do $$ begin if (select description from public.proofs where record_id='00000000-0000-4000-8000-000000000040')<>'updated' then raise exception 'FAIL: stale proof body';end if;end $$;
reset role;set role anon; select set_config('request.jwt.claim.sub','',false);
do $$ begin if exists(select 1 from public.prof_share_excerpt('00000000-0000-4000-8000-000000000040')) then raise exception 'FAIL: edited text still shared';end if;end $$;
reset role;set role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$ begin
  begin
    insert into public.proofs(owner_id,domain,title,record_id,visibility) values(auth.uid(),'business','forged','00000000-0000-4000-8000-000000000040','public');
    raise exception 'FAIL: forged record ownership';
  exception when insufficient_privilege then null;end;
end $$;
reset role;set role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select public.prof_create_record('00000000-0000-4000-8000-000000000042','business','proof','cascade fixture','private',null,null,'[]');
delete from public.records where id='00000000-0000-4000-8000-000000000042';
do $$ begin if exists(select 1 from public.proofs where record_id='00000000-0000-4000-8000-000000000042') then raise exception 'FAIL: cascade delete';end if;end $$;
reset role;
select 'PASS: DM outsider, malformed membership, org, direction, atomic proof, activity deduplication, sharing opt-in and revocation' as result;
