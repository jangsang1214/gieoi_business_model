-- Read-only operator preflight. Run before staging rollout and again before production.
-- Nonzero integrity counts require review; never delete/repair real data automatically.
select
 (select count(*) from public.records r where r.type='proof' and not exists(select 1 from public.proofs p join public.proof_provenance x on x.proof_id=p.id where p.record_id=r.id and p.owner_id=r.author_id and x.kind='self')) orphan_proof_records,
 (select count(*) from (select record_id from public.proofs where record_id is not null group by record_id having count(*)>1) x) duplicate_proofs,
 (select count(*) from public.proofs p join public.records r on r.id=p.record_id where r.author_id<>p.owner_id or r.domain<>p.domain or r.visibility<>p.visibility or r.body<>p.description or p.title<>coalesce(nullif(left(trim(r.body),80),''),'Proof') or p.goal_id is distinct from r.goal_id or p.team_id is distinct from r.team_id) mismatched_linked_proofs,
 (select count(*) from (select user_id from public.account_deletion_requests where status in ('pending','processing') group by user_id having count(*)>1) x) duplicate_open_requests,
 (select count(*) from public.opportunities where verified_organization) existing_verified_organizations,
 (select count(*) from public.records r where jsonb_typeof(r.media)<>'array') nonarray_media,
 (select count(*) from storage.buckets where id='record-media' and public) public_record_media_buckets;
