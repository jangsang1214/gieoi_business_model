-- Operator-only read-only aggregate; do not expose via the public API.
-- Activation: verified email + first Goal and Journey creation within 24 hours, linked Goal.
-- D7: at least one new Journey/Proof 7-8 days after first activation; only mature cohort.
with confirmed as (
 select id,email_confirmed_at as enrolled from auth.users where email_confirmed_at is not null
), activation as (
 select c.id,c.enrolled,min(greatest(g.created_at,r.created_at)) as activated
 from confirmed c
 join public.goals g on g.owner_id=c.id and g.created_at>=c.enrolled and g.created_at<c.enrolled+interval '24 hours'
 join public.records r on r.author_id=c.id and r.goal_id=g.id and r.type='journey' and r.created_at>=c.enrolled and r.created_at<c.enrolled+interval '24 hours'
 group by c.id,c.enrolled
), mature as (select * from activation where activated+interval '8 days'<=now())
select (select count(*) from confirmed) verified_accounts,
 (select count(*) from confirmed where enrolled+interval '24 hours'<=now()) mature_activation_denominator,
 (select count(*) from activation where enrolled+interval '24 hours'<=now()) activated_24h,
 (select count(*) from mature) d7_denominator,
 (select count(*) from mature a where exists(select 1 from public.records r where r.author_id=a.id and r.type in ('journey','proof') and r.created_at>=a.activated+interval '7 days' and r.created_at<a.activated+interval '8 days')) d7_core_return,
 (select count(distinct user_id) from public.prof_beta_daily_activity where visit_day>=(now() at time zone 'Asia/Seoul')::date-6) home_active_7d,
 (select count(*) from (select conversation_id from public.messages group by conversation_id having count(distinct sender_id)>=2) c) conversations_with_messages;
