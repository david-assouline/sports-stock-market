-- Activation funnel and early retention for accounts created in the last 30 days.
-- Read-only. Run: supabase db query --linked -f scripts/activation-funnel.sql
-- Excludes test and house accounts, like get_daily_app_digest. game_visits is the
-- app-open signal (one row per signed-in local day); d1/d7 count only accounts
-- old enough to have had the chance.
with players as (
  select u.id, u.created_at, u.onboarded_at, u.has_completed_first_trade, u.favorite_team_id, u.referred_by
  from public.users u join auth.users a on a.id=u.id
  where coalesce(a.raw_app_meta_data->>'test_account','')<>'native_e2e'
    and lower(coalesce(a.email,'')) not like 'sporty-e2e%'
    and not exists (select 1 from public.house_accounts h where h.user_id=u.id)
    and u.created_at >= now()-interval '30 days'
), ft as (
  select t.user_id, min(t.created_at) first_trade_at from public.transactions t join players p on p.id=t.user_id
  where t.type in ('BUY','SELL') and t.status='COMPLETED' group by 1
), v as (
  select p.id, min(g.day) d0,
    bool_or(g.day = (select min(day) from public.game_visits x where x.user_id=p.id)+1) d1,
    bool_or(g.day between (select min(day) from public.game_visits x where x.user_id=p.id)+1 and (select min(day) from public.game_visits x where x.user_id=p.id)+7) w1,
    bool_or(g.day = (select min(day) from public.game_visits x where x.user_id=p.id)+7) d7,
    count(*) visit_days
  from players p join public.game_visits g on g.user_id=p.id group by p.id
)
select count(*) accounts,
 count(*) filter (where onboarded_at is not null) onboarded,
 count(*) filter (where favorite_team_id is not null) with_fav,
 count(*) filter (where referred_by is not null) referred,
 count(ft.user_id) traded_ever,
 count(*) filter (where ft.first_trade_at < p.created_at + interval '1 hour') trade_1h,
 count(*) filter (where ft.first_trade_at < p.created_at + interval '1 day') trade_24h,
 percentile_cont(0.5) within group (order by extract(epoch from ft.first_trade_at-p.created_at)/60) median_min_to_trade,
 percentile_cont(0.5) within group (order by extract(epoch from p.onboarded_at-p.created_at)/60) median_min_to_onboard,
 count(v.id) visited,
 count(*) filter (where v.d1) d1_ret,
 count(*) filter (where p.created_at < now()-interval '2 days') d1_eligible,
 count(*) filter (where v.d1 and p.created_at < now()-interval '2 days') d1_ret_elig,
 count(*) filter (where p.created_at < now()-interval '8 days') d7_eligible,
 count(*) filter (where v.d7 and p.created_at < now()-interval '8 days') d7_ret_elig,
 count(*) filter (where v.w1 and p.created_at < now()-interval '8 days') w1_ret_elig,
 count(*) filter (where v.visit_days=1) one_day_only,
 count(*) filter (where p.has_completed_first_trade) flag_traders,
 count(*) filter (where p.has_completed_first_trade and p.onboarded_at is null) traders_not_onboarded
from players p left join ft on ft.user_id=p.id left join v on v.id=p.id
