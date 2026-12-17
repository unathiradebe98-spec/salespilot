create table public.pilot_identity(
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 alias text not null check(alias ~ '^[A-Za-z][A-Za-z0-9_]{2,23}$'),
 listed boolean not null default false
);
create unique index pilot_alias on public.pilot_identity(lower(alias));
alter table public.pilot_identity enable row level security;
revoke all on public.pilot_identity from public,anon,authenticated;
grant select,insert,update,delete on public.pilot_identity to authenticated;
create policy manage_self on public.pilot_identity for all to authenticated
using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create index pilot_activity on public.pilot_events(actor,kind,created_at);
-- Only opt-in aliases and aggregate points leave the private function.
create function app_private.pilot_ranking() returns table(handle text,weekly bigint,xp bigint)
language sql stable security definer set search_path='' as $$
 select i.alias, count(e.id) filter(where e.created_at>=date_trunc('week',now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg'),count(e.id)*10
 from public.pilot_identity i left join public.pilot_events e on e.actor=i.user_id and e.kind='Sale'
 where i.listed and auth.uid() is not null
 group by i.alias order by 2 desc,3 desc,1 limit 100
$$;
revoke execute on function app_private.pilot_ranking() from public,anon;
grant execute on function app_private.pilot_ranking() to authenticated;
create view public.pilot_board with (security_invoker=true) as select * from app_private.pilot_ranking();
revoke all on public.pilot_board from public,anon,authenticated;
grant select on public.pilot_board to authenticated;
