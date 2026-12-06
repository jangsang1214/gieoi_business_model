-- Read-only catalog inventory. Does not use account IDs, read user content,
-- mutate rows, change policies or execute deletion. Run before planning the
-- operator workflow. Catalog coverage is NOT a full account data inventory:
-- also review array/JSON references, triggers, storage, auth sessions and backups.
select
  source_ns.nspname as source_schema,
  source.relname as source_table,
  c.conname as constraint_name,
  target_ns.nspname as target_schema,
  target.relname as target_table,
  pg_get_constraintdef(c.oid) as definition
from pg_constraint c
join pg_class source on source.oid = c.conrelid
join pg_namespace source_ns on source_ns.oid = source.relnamespace
join pg_class target on target.oid = c.confrelid
join pg_namespace target_ns on target_ns.oid = target.relnamespace
where c.contype = 'f'
  and source_ns.nspname in ('public', 'storage')
  and target_ns.nspname in ('public', 'auth', 'storage')
order by source_schema, source_table, constraint_name;

-- Conflict count only; investigate in a restricted operator context if nonzero.
-- Do not create a new unique index or mutate requests automatically.
select count(*) as users_with_multiple_open_requests
from (
  select user_id
  from public.account_deletion_requests
  where status in ('pending', 'processing')
  group by user_id
  having count(*) > 1
) conflicts;
