-- Isolated CI only: prove the additive contract can be removed without data
-- or policy changes. The final ROLLBACK restores the candidate functions.
begin;
drop function public.pilot_create_customer(uuid,text,text,text);
drop function public.pilot_customer_page(uuid,text,text,uuid,integer);
drop function app_private.pilot_duplicate_phone_key(text);
do $$begin
 if to_regprocedure('public.pilot_create_customer(uuid,text,text,text)') is not null
 or to_regprocedure('public.pilot_customer_page(uuid,text,text,uuid,integer)') is not null
 or to_regprocedure('app_private.pilot_duplicate_phone_key(text)') is not null then
   raise exception 'Rollback did not remove all additive functions';
 end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='leads' and policyname='leads_select_member')
 or not has_table_privilege('authenticated','public.leads','INSERT') then
   raise exception 'Legacy lead permissions changed';
 end if;
end $$;
select 'rollback verified' as result;
rollback;
do $$begin
 if to_regprocedure('public.pilot_create_customer(uuid,text,text,text)') is null
 or to_regprocedure('public.pilot_customer_page(uuid,text,text,uuid,integer)') is null then raise exception 'Rollback rehearsal failed to restore candidate'; end if;
end $$;
