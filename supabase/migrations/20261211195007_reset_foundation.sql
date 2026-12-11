create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index categories_owner_name on public.categories (user_id, lower(data->>'name'));
create table public.tracking_parameters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  data jsonb not null check (jsonb_typeof(data) = 'object' and data->>'kind' in
    ('boolean','integer','decimal','counter','percentage','duration','time','date','rating','text','single','multiple','measurement','currency')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index parameters_owner on public.tracking_parameters (user_id);
create unique index parameters_owner_template on public.tracking_parameters (user_id, (data->>'template'))
  where data->>'template' is not null;
create table public.parameter_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  parameter_id uuid not null,
  effective date not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (parameter_id, user_id) references public.tracking_parameters(id, user_id) on delete cascade,
  unique (parameter_id, effective)
);
create index rules_owner on public.parameter_rules (user_id, effective);
create table public.parameter_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  parameter_id uuid not null,
  record_date date not null,
  occurred_at timestamptz,
  single_entry boolean not null default false,
  data jsonb not null check (jsonb_typeof(data) = 'object' and data ? 'value'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (parameter_id, user_id) references public.tracking_parameters(id, user_id) on delete cascade
);
create index entries_owner_date on public.parameter_entries (user_id, record_date desc);
create index entries_parameter_date on public.parameter_entries (parameter_id, record_date);
create unique index entries_one_per_day on public.parameter_entries(parameter_id, record_date) where single_entry;
create table public.domain_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  kind text not null check (kind in ('sleep','book','reading','exercise','plan','workout','meal','product','journal','urge','appointment')),
  parent_id uuid,
  record_date date not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (parent_id, user_id) references public.domain_records(id, user_id) on delete cascade deferrable initially deferred
);
create index domain_owner_date on public.domain_records (user_id, record_date desc);
create index domain_parent on public.domain_records (parent_id,user_id);
create unique index journal_one_per_day on public.domain_records(user_id,record_date) where kind = 'journal';
create table public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  path text not null unique,
  category text not null check (category in ('body','skin','hair-front','hair-temples','hair-crown','dental','screen','book')),
  record_date date not null,
  created_at timestamptz not null default now(),
  check (split_part(path, '/', 1) = user_id::text)
);
create index photos_owner_date on public.progress_photos (user_id, record_date desc);

create function public.reset_touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.reset_touch() from public;

do $$
declare table_name text;
begin
  foreach table_name in array array['profiles','categories','tracking_parameters','parameter_rules','parameter_entries','domain_records','progress_photos'] loop
    execute format('alter table public.%I enable row level security',table_name);
    execute format('revoke all on public.%I from anon, public',table_name);
    execute format('grant select,insert,update,delete on public.%I to authenticated',table_name);
    execute format('create policy owner_select on public.%I for select to authenticated using ((select auth.uid()) = user_id)',table_name);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id and not (select (auth.jwt()->>''is_anonymous'')::boolean is true))',table_name);
    execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',table_name);
    execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',table_name);
    if table_name <> 'progress_photos' then
      execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.reset_touch()',table_name);
    end if;
  end loop;
end $$;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('reset-private','reset-private',false,4194304,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
create policy reset_read on storage.objects for select to authenticated
using (bucket_id = 'reset-private' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy reset_insert on storage.objects for insert to authenticated
with check (bucket_id = 'reset-private' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy reset_delete on storage.objects for delete to authenticated
using (bucket_id = 'reset-private' and (storage.foldername(name))[1] = (select auth.uid())::text);

create function public.reset_save_parameter(p jsonb, r jsonb default null)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.tracking_parameters (id,data) values ((p->>'id')::uuid,p)
  on conflict (id) do update set data = excluded.data;
  if r is not null then
    if r->>'parameterId' is distinct from p->>'id' then raise exception 'Invalid rule owner'; end if;
    insert into public.parameter_rules (id,parameter_id,effective,data)
    values ((r->>'id')::uuid,(r->>'parameterId')::uuid,(r->>'effective')::date,r)
    on conflict (parameter_id,effective) do update set data = excluded.data || jsonb_build_object('id', public.parameter_rules.id);
  end if;
end $$;
revoke execute on function public.reset_save_parameter(jsonb,jsonb) from public, anon;
grant execute on function public.reset_save_parameter(jsonb,jsonb) to authenticated;

create function public.reset_reorder(ids uuid[])
returns void language sql security invoker set search_path = '' as $$
  update public.tracking_parameters p set data = jsonb_set(p.data,'{position}',to_jsonb(s.pos - 1))
  from unnest(ids) with ordinality as s(id,pos) where p.id = s.id and p.user_id = (select auth.uid())
$$;
revoke execute on function public.reset_reorder(uuid[]) from public, anon;
grant execute on function public.reset_reorder(uuid[]) to authenticated;

create function public.reset_restore(payload jsonb, onboarding boolean default false)
returns void language plpgsql security invoker set search_path = '' as $$
declare owner uuid := auth.uid();
begin
  if owner is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner::text, 0));
  if onboarding and exists(select 1 from public.profiles where user_id = owner) then
    raise exception 'Profile already exists';
  end if;
  delete from public.domain_records where user_id = owner;
  delete from public.tracking_parameters where user_id = owner;
  delete from public.categories where user_id = owner;
  if payload->'profile' <> 'null'::jsonb then
    insert into public.profiles(user_id,data) values (owner,payload->'profile')
      on conflict (user_id) do update set data=excluded.data;
  else
    delete from public.profiles where user_id = owner;
  end if;
  insert into public.categories(id,user_id,data) select (x->>'id')::uuid,owner,x from jsonb_array_elements(payload->'categories') x;
  insert into public.tracking_parameters(id,user_id,data) select (x->>'id')::uuid,owner,x from jsonb_array_elements(payload->'parameters') x;
  insert into public.parameter_rules(id,user_id,parameter_id,effective,data)
    select (x->>'id')::uuid,owner,(x->>'parameterId')::uuid,(x->>'effective')::date,x from jsonb_array_elements(payload->'rules') x;
  insert into public.parameter_entries(id,user_id,parameter_id,record_date,occurred_at,single_entry,data)
    select (x->>'id')::uuid,owner,p.id,(x->>'date')::date,(x->>'timestamp')::timestamptz,
      not coalesce((p.data->>'multiple')::boolean,false),x
    from jsonb_array_elements(payload->'entries') x join public.tracking_parameters p on p.id=(x->>'parameterId')::uuid and p.user_id=owner;
  insert into public.domain_records(id,user_id,kind,parent_id,record_date,data)
    select (x->>'id')::uuid,owner,x->>'kind',(x->>'parentId')::uuid,(x->>'date')::date,x from jsonb_array_elements(payload->'documents') x;
end $$;
revoke execute on function public.reset_restore(jsonb,boolean) from public, anon;
grant execute on function public.reset_restore(jsonb,boolean) to authenticated;
