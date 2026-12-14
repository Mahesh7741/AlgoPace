create table if not exists public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('admin')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table if not exists public.sheets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  description text not null default '',
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  is_system boolean not null default false,
  system_key text unique,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_system and owner_id is null) or (not is_system and owner_id is not null))
);

create table if not exists public.sheet_permissions (
  sheet_id uuid not null references public.sheets (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  user_email text not null,
  permission text not null check (permission in ('viewer', 'editor', 'blocked')),
  granted_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (sheet_id, user_id)
);

create index if not exists sheet_permissions_user_idx
  on public.sheet_permissions (user_id, sheet_id);

create table if not exists public.sheet_modules (
  id uuid primary key default gen_random_uuid(),
  sheet_id uuid not null references public.sheets (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  sort_order integer not null default 0 check (sort_order >= 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (sheet_id, name)
);

create index if not exists sheet_modules_order_idx
  on public.sheet_modules (sheet_id, sort_order);

insert into public.sheets (id, name, description, visibility, is_system, system_key)
values (
  '11111111-1111-4111-8111-111111111111',
  'Striver A2Z DSA Sheet',
  'The default DSA question catalog.',
  'public',
  true,
  'strivers-a2z'
)
on conflict (id) do nothing;

alter table public.questions
  add column if not exists sheet_id uuid,
  add column if not exists archived_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

update public.questions
set sheet_id = '11111111-1111-4111-8111-111111111111'
where sheet_id is null;

alter table public.questions
  alter column sheet_id set not null;

alter table public.questions
  add constraint questions_sheet_id_fkey
  foreign key (sheet_id) references public.sheets (id) on delete cascade;

insert into public.sheet_modules (sheet_id, name, sort_order)
select
  '11111111-1111-4111-8111-111111111111',
  topic,
  min(topic_order)
from public.questions
group by topic
on conflict (sheet_id, name) do update
set sort_order = excluded.sort_order;

alter table public.questions
  add constraint questions_sheet_topic_fkey
  foreign key (sheet_id, topic)
  references public.sheet_modules (sheet_id, name)
  on update cascade
  on delete cascade;

create index if not exists questions_sheet_order_idx
  on public.questions (sheet_id, topic_order, sort_order);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.can_read_sheet(p_sheet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.sheets s
    where s.id = p_sheet_id
      and (
        s.archived_at is null
        or s.owner_id = auth.uid()
        or (s.is_system and public.is_admin())
      )
      and (
        s.is_system
        or s.owner_id = auth.uid()
        or (
          auth.uid() is not null
          and not exists (
            select 1
            from public.sheet_permissions blocked
            where blocked.sheet_id = s.id
              and blocked.user_id = auth.uid()
              and blocked.permission = 'blocked'
          )
          and (
            s.visibility = 'public'
            or exists (
              select 1
              from public.sheet_permissions sp
              where sp.sheet_id = s.id
                and sp.user_id = auth.uid()
                and sp.permission in ('viewer', 'editor')
            )
          )
        )
      )
  );
$$;

create or replace function public.can_edit_sheet(p_sheet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.sheets s
    where s.id = p_sheet_id
      and (
        (s.is_system and public.is_admin())
        or (not s.is_system and s.owner_id = auth.uid())
        or (
          not s.is_system
          and exists (
            select 1
            from public.sheet_permissions sp
            where sp.sheet_id = s.id
              and sp.user_id = auth.uid()
              and sp.permission = 'editor'
          )
        )
      )
  );
$$;

create or replace function public.can_manage_sheet(p_sheet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.sheets s
    where s.id = p_sheet_id
      and (
        (s.is_system and public.is_admin())
        or (not s.is_system and s.owner_id = auth.uid())
      )
  );
$$;

create or replace function public.update_sheet_module(
  p_module_id uuid,
  p_name text,
  p_sort_order integer
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sheet_id uuid;
  v_name text := trim(p_name);
begin
  if v_name is null or v_name = '' or length(v_name) > 100 or p_sort_order is null or p_sort_order < 0 then
    raise exception 'Enter a module name and a non-negative order.';
  end if;

  select sheet_id into v_sheet_id
  from public.sheet_modules
  where id = p_module_id;

  if v_sheet_id is null or not public.can_edit_sheet(v_sheet_id) then
    raise exception 'You do not have permission to edit this module.';
  end if;

  update public.sheet_modules
  set name = v_name,
      sort_order = p_sort_order,
      updated_at = now()
  where id = p_module_id;

  update public.questions
  set topic_order = p_sort_order,
      updated_at = now()
  where sheet_id = v_sheet_id
    and topic = v_name;
end;
$$;

create or replace function public.grant_sheet_access(
  p_sheet_id uuid,
  p_email text,
  p_permission text
)
returns table (user_id uuid, user_email text, permission text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_email text := lower(trim(p_email));
  v_permission text := lower(trim(p_permission));
begin
  if auth.uid() is null or not public.can_manage_sheet(p_sheet_id) then
    raise exception 'Only the sheet owner can manage access.';
  end if;
  if v_permission not in ('viewer', 'editor', 'blocked') then
    raise exception 'Choose Viewer, Editor, or Block access.';
  end if;
  if v_email = '' then
    raise exception 'Enter the email address of an AlgoPace user.';
  end if;

  select u.id, lower(u.email)
  into v_user_id, v_email
  from auth.users u
  where lower(u.email) = v_email
  limit 1;

  if v_user_id is null then
    raise exception 'No AlgoPace account was found for that email.';
  end if;
  if v_user_id = auth.uid() then
    raise exception 'You already own this sheet.';
  end if;

  insert into public.sheet_permissions (sheet_id, user_id, user_email, permission, granted_by)
  values (p_sheet_id, v_user_id, v_email, v_permission, auth.uid())
  on conflict (sheet_id, user_id) do update
    set user_email = excluded.user_email,
        permission = excluded.permission,
        granted_by = excluded.granted_by,
        created_at = now();

  return query select v_user_id, v_email, v_permission;
end;
$$;

create or replace function public.prevent_question_identity_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id or new.sheet_id <> old.sheet_id then
    raise exception 'A question ID and its sheet cannot be changed after creation.';
  end if;
  return new;
end;
$$;

drop trigger if exists questions_identity_immutable on public.questions;
create trigger questions_identity_immutable
before update on public.questions
for each row execute function public.prevent_question_identity_change();

alter table public.user_roles enable row level security;
alter table public.sheets enable row level security;
alter table public.sheet_permissions enable row level security;
alter table public.sheet_modules enable row level security;
alter table public.questions enable row level security;

drop policy if exists "Signed-in users can read the question catalog" on public.questions;
drop policy if exists "Users can read accessible sheets" on public.sheets;
create policy "Users can read accessible sheets"
  on public.sheets for select to authenticated
  using (public.can_read_sheet(id));

drop policy if exists "Users can create owned sheets" on public.sheets;
create policy "Users can create owned sheets"
  on public.sheets for insert to authenticated
  with check (owner_id = auth.uid() and not is_system);

drop policy if exists "Owners manage sheets and admins manage the system sheet" on public.sheets;
create policy "Owners manage sheets and admins manage the system sheet"
  on public.sheets for update to authenticated
  using (public.can_manage_sheet(id))
  with check (
    (not is_system and owner_id = auth.uid())
    or (is_system and owner_id is null and public.is_admin())
  );

drop policy if exists "Users can read sheet permissions" on public.sheet_permissions;
create policy "Users can read sheet permissions"
  on public.sheet_permissions for select to authenticated
  using (user_id = auth.uid() or public.can_manage_sheet(sheet_id));

drop policy if exists "Owners manage sheet permissions" on public.sheet_permissions;
create policy "Owners manage sheet permissions"
  on public.sheet_permissions for all to authenticated
  using (public.can_manage_sheet(sheet_id))
  with check (public.can_manage_sheet(sheet_id));

drop policy if exists "Users can read accessible modules" on public.sheet_modules;
create policy "Users can read accessible modules"
  on public.sheet_modules for select to authenticated
  using (
    public.can_read_sheet(sheet_id)
    and (archived_at is null or public.can_edit_sheet(sheet_id))
  );

drop policy if exists "Editors manage sheet modules" on public.sheet_modules;
create policy "Editors manage sheet modules"
  on public.sheet_modules for all to authenticated
  using (public.can_edit_sheet(sheet_id))
  with check (public.can_edit_sheet(sheet_id));

drop policy if exists "Users can read accessible questions" on public.questions;
create policy "Users can read accessible questions"
  on public.questions for select to authenticated
  using (
    public.can_read_sheet(sheet_id)
    and (
      public.can_edit_sheet(sheet_id)
      or (
        archived_at is null
        and exists (
          select 1
          from public.sheet_modules m
          where m.sheet_id = questions.sheet_id
            and m.name = questions.topic
            and m.archived_at is null
        )
      )
    )
  );

drop policy if exists "Editors manage sheet questions" on public.questions;
create policy "Editors manage sheet questions"
  on public.questions for all to authenticated
  using (public.can_edit_sheet(sheet_id))
  with check (public.can_edit_sheet(sheet_id));

revoke all on public.user_roles from anon, authenticated;
revoke all on public.sheets from anon, authenticated;
revoke all on public.sheet_permissions from anon, authenticated;
revoke all on public.sheet_modules from anon, authenticated;
grant select, insert, update on public.sheets to authenticated;
grant select, insert, update, delete on public.sheet_permissions to authenticated;
grant select, insert, update on public.sheet_modules to authenticated;
grant select, insert, update on public.questions to authenticated;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.can_read_sheet(uuid) from public, anon;
revoke all on function public.can_edit_sheet(uuid) from public, anon;
revoke all on function public.can_manage_sheet(uuid) from public, anon;
revoke all on function public.update_sheet_module(uuid, text, integer) from public, anon;
revoke all on function public.grant_sheet_access(uuid, text, text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_read_sheet(uuid) to authenticated;
grant execute on function public.can_edit_sheet(uuid) to authenticated;
grant execute on function public.can_manage_sheet(uuid) to authenticated;
grant execute on function public.update_sheet_module(uuid, text, integer) to authenticated;
grant execute on function public.grant_sheet_access(uuid, text, text) to authenticated;

grant all on public.user_roles to service_role;
grant all on public.sheets to service_role;
grant all on public.sheet_permissions to service_role;
grant all on public.sheet_modules to service_role;
grant all on public.questions to service_role;
