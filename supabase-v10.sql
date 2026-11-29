-- حراث v10: لوحة تحكم المشرف والإحصائيات
-- شغّله على 3 أجزاء، كل جزء لوحده (امسح المحرر، الصق، Run).

-- ========== الجزء 1: عدّادات الطلب (أنواع ومحافظات وطلبات مش متوفرة) ==========
create table if not exists public.counters (
  kind text not null,
  term text not null,
  n integer not null default 1,
  primary key (kind, term)
);
alter table public.counters enable row level security;

create or replace function public.bump(k text, t text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if k not in ('unmet', 'type', 'gov') or t is null or char_length(t) not between 2 and 40 then
    return;
  end if;
  insert into public.counters (kind, term, n) values (k, t, 1)
  on conflict (kind, term) do update set n = public.counters.n + 1;
end $$;
revoke all on function public.bump(text, text) from public;
grant execute on function public.bump(text, text) to anon, authenticated;

-- ========== الجزء 2: دالة الإحصائيات (للمشرف فقط) ==========
create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public, auth as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'not admin';
  end if;
  return json_build_object(
    'users', (select count(*) from auth.users),
    'users7', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'equipment', (select count(*) from public.equipment),
    'equipment7', (select count(*) from public.equipment where created_at > now() - interval '7 days'),
    'owners', (select count(distinct owner_id) from public.equipment),
    'pending', (select count(*) from public.lexicon where approved = false and kind = 'alias'),
    'approved', (select count(*) from public.lexicon where approved = true),
    'by_type', (select coalesce(json_agg(x), '[]'::json) from (select type as k, count(*) as n from public.equipment group by type order by n desc) x),
    'by_gov', (select coalesce(json_agg(x), '[]'::json) from (select gov as k, count(*) as n from public.equipment group by gov order by n desc limit 10) x),
    'daily', (select coalesce(json_agg(x order by x.k), '[]'::json) from (
        select to_char(d, 'MM-DD') as k, (select count(*) from public.equipment e where e.created_at::date = d::date) as n
        from generate_series((current_date - 13)::timestamp, current_date::timestamp, interval '1 day') d) x),
    'demand_type', (select coalesce(json_agg(x), '[]'::json) from (select term as k, n from public.counters where kind = 'type' order by n desc limit 8) x),
    'demand_gov', (select coalesce(json_agg(x), '[]'::json) from (select term as k, n from public.counters where kind = 'gov' order by n desc limit 8) x),
    'unmet', (select coalesce(json_agg(x), '[]'::json) from (select term as k, n from public.counters where kind = 'unmet' order by n desc limit 10) x)
  );
end $$;
revoke all on function public.admin_stats() from public;
grant execute on function public.admin_stats() to authenticated;

-- ========== الجزء 3: المشرف يقدر يحذف أي معدة أو صورة مخالفة ==========
drop policy if exists "admin delete equipment" on public.equipment;
create policy "admin delete equipment" on public.equipment for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()));
drop policy if exists "admin delete photos" on storage.objects;
create policy "admin delete photos" on storage.objects for delete to authenticated
  using (bucket_id = 'equipment-photos' and exists (select 1 from public.admins a where a.user_id = auth.uid()));
