-- حراث v6: الصور في Storage، مراجعة المشرف، الحماية من الإساءة
-- شغّله مرة واحدة في SQL Editor. (تعيين المشرف في استعلام منفصل.)

-- 1) Storage للصور: القراءة عامة، والرفع والحذف لصاحب الصورة بس
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('equipment-photos', 'equipment-photos', true, 1048576, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

drop policy if exists "upload own photos" on storage.objects;
drop policy if exists "delete own photos" on storage.objects;
create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'equipment-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'equipment-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2) جدول المشرفين + صلاحيات المراجعة على القاموس
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
drop policy if exists "read own admin row" on public.admins;
create policy "read own admin row" on public.admins for select to authenticated using (user_id = auth.uid());
grant select on public.admins to authenticated;

drop policy if exists "admin read lexicon" on public.lexicon;
drop policy if exists "admin update lexicon" on public.lexicon;
drop policy if exists "admin delete lexicon" on public.lexicon;
create policy "admin read lexicon" on public.lexicon for select to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()));
create policy "admin update lexicon" on public.lexicon for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));
create policy "admin delete lexicon" on public.lexicon for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()));
grant select, insert, update, delete on public.lexicon to authenticated;

-- 3) الحماية من الإساءة
-- 3-أ) منع تكرار نفس الكلمة المقترحة
delete from public.lexicon a using public.lexicon b
  where a.id > b.id and a.kind = b.kind and a.term = b.term and coalesce(a.meaning_key, '') = coalesce(b.meaning_key, '');
create unique index if not exists lexicon_unique_suggestion on public.lexicon (kind, term, coalesce(meaning_key, ''));

-- 3-ب) سقف على الاقتراحات الجديدة: 200 في الساعة للمشروع كله
create or replace function public.limit_lexicon() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.lexicon where approved = false and created_at > now() - interval '1 hour') >= 200 then
    raise exception 'too many suggestions';
  end if;
  return new;
end $$;
drop trigger if exists lexicon_limits on public.lexicon;
create trigger lexicon_limits before insert on public.lexicon for each row execute function public.limit_lexicon();

-- 3-ج) سقف على معدات الحساب الواحد: 30 معدة، و5 في الساعة
create or replace function public.limit_equipment() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.equipment where owner_id = auth.uid()) >= 30 then
    raise exception 'max equipment per account reached';
  end if;
  if (select count(*) from public.equipment where owner_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too many uploads, try later';
  end if;
  return new;
end $$;
drop trigger if exists equipment_limits on public.equipment;
create trigger equipment_limits before insert on public.equipment for each row execute function public.limit_equipment();
