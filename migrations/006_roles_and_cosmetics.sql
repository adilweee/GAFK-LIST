-- Run once in the Supabase SQL Editor after 005_profile_uploads.sql.
create table if not exists public.custom_roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 40),
  permissions text[] not null default '{}',
  builtin_key text unique,
  created_at timestamptz not null default now()
);
create table if not exists public.profile_custom_roles (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid not null references public.custom_roles(id) on delete cascade,
  primary key (profile_id, role_id)
);
insert into public.custom_roles (name, builtin_key, permissions)
values ('Moderator', 'moderator', array['levels.place','levels.aredl','levels.edit','reports.resolve'])
on conflict (builtin_key) do nothing;
alter table public.custom_roles enable row level security;
alter table public.profile_custom_roles enable row level security;
alter table public.profiles add column if not exists selected_badge text;
alter table public.profiles add column if not exists profile_frame text not null default 'none';

create or replace function public.set_profile_custom_roles(target_id uuid, role_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = target_id and role <> 'owner') then
    raise exception 'User not found or owner protected';
  end if;
  if exists (select 1 from unnest(role_ids) as r(id) where not exists (select 1 from custom_roles c where c.id = r.id)) then
    raise exception 'Unknown role';
  end if;
  delete from profile_custom_roles where profile_id = target_id;
  insert into profile_custom_roles(profile_id, role_id)
    select target_id, id from (select distinct unnest(role_ids) as id) roles;
  update profiles set role = 'user' where id = target_id and role = 'moderator';
end;
$$;
revoke all on function public.set_profile_custom_roles(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.set_profile_custom_roles(uuid, uuid[]) to service_role;
