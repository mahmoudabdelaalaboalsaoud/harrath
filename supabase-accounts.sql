-- حراث: الحسابات وتعديل المعدات (شغّله مرة واحدة في SQL Editor)
alter table public.equipment add column if not exists owner_id uuid default auth.uid();

drop policy if exists "add equipment" on public.equipment;
drop policy if exists "add own equipment" on public.equipment;
drop policy if exists "update own equipment" on public.equipment;
drop policy if exists "delete own equipment" on public.equipment;

create policy "add own equipment" on public.equipment for insert to authenticated with check (owner_id = auth.uid());
create policy "update own equipment" on public.equipment for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own equipment" on public.equipment for delete to authenticated using (owner_id = auth.uid());

grant usage on schema public to anon, authenticated;
grant select on public.equipment to anon;
grant select, insert, update, delete on public.equipment to authenticated;
grant select, insert on public.lexicon to anon, authenticated;
