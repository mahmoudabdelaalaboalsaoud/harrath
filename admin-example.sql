-- غيّر الإيميل بإيميلك بالظبط (نفس إيميل الحساب اللي سجّلت بيه في الموقع)، وبعدين شغّله
insert into public.admins (user_id)
select id from auth.users where email = 'ضع-إيميلك-هنا@gmail.com'
on conflict do nothing;
-- للتأكد: لازم يرجّع صف واحد
select * from public.admins;
