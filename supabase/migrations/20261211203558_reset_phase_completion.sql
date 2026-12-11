-- Snapshot the original scheduling settings before subsequent parameter edits.
update public.parameter_rules r
set data = jsonb_build_object(
  'cadence',t.data->'trackingFrequency','aggregation',t.data->'aggregation',
  'trackingStart',t.data->'start','trackingEnd',t.data->'end'
) || r.data
from public.tracking_parameters t
where t.id=r.parameter_id and t.user_id=r.user_id;

create or replace function public.reset_save_parameter(p jsonb, r jsonb default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  owner uuid := auth.uid();
  previous jsonb;
  snapshot jsonb;
  local_day date;
  effective_day date;
  active_rule jsonb;
begin
  if owner is null then raise exception 'Authentication required'; end if;
  select data into previous from public.tracking_parameters
    where id=(p->>'id')::uuid and user_id=owner for update;
  select (current_timestamp at time zone coalesce(data->>'timezone','Europe/Istanbul'))::date into local_day
    from public.profiles where user_id=owner;
  local_day := coalesce(local_day,(current_timestamp at time zone 'Europe/Istanbul')::date);

  snapshot := jsonb_build_object(
    'cadence',p->'trackingFrequency','aggregation',p->'aggregation',
    'trackingStart',p->'start','trackingEnd',p->'end'
  );

  if previous is not null then
    if p->>'template' is distinct from previous->>'template' then raise exception 'Template cannot change'; end if;
    if r is not null and (r->>'effective')::date<local_day then raise exception 'Past targets cannot change'; end if;
    if previous->'trackingFrequency' is distinct from p->'trackingFrequency'
       or previous->'aggregation' is distinct from p->'aggregation'
       or previous->'start' is distinct from p->'start'
       or previous->'end' is distinct from p->'end' then
      update public.parameter_rules set data=data || snapshot
        where parameter_id=(p->>'id')::uuid and user_id=owner and effective>=local_day;
      if r is null then
        select data into active_rule from public.parameter_rules
          where parameter_id=(p->>'id')::uuid and user_id=owner and effective<=local_day
            and (data->>'until' is null or (data->>'until')::date>=local_day)
          order by effective desc limit 1;
        if active_rule is not null then
          r := active_rule || jsonb_build_object('id',gen_random_uuid(),'effective',local_day);
        end if;
      end if;
    end if;
  end if;
  insert into public.tracking_parameters (id,data) values ((p->>'id')::uuid,p)
    on conflict (id) do update set data=excluded.data;
  if r is not null then
    if r->>'parameterId' is distinct from p->>'id' then raise exception 'Invalid rule owner'; end if;
    effective_day := (r->>'effective')::date;
    insert into public.parameter_rules (id,parameter_id,effective,data)
      values ((r->>'id')::uuid,(r->>'parameterId')::uuid,effective_day,r || snapshot)
      on conflict (parameter_id,effective) do update
        set data=excluded.data || jsonb_build_object('id',public.parameter_rules.id);
  end if;
end $$;

alter table public.progress_photos add column book_key uuid;
alter table public.progress_photos
  add constraint progress_photos_book_category check (book_key is null or category='book');
create index progress_photos_owner_book on public.progress_photos(user_id,book_key)
  where book_key is not null;
create unique index domain_records_owner_book_cover on public.domain_records
  (user_id,coalesce(data#>>'{data,coverKey}',id::text)) where kind='book';

create function public.reset_check_book_photo() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.book_key is not null and not exists (
    select 1 from public.domain_records d
    where d.user_id=new.user_id and d.kind='book'
      and coalesce(d.data#>>'{data,coverKey}',d.id::text)=new.book_key::text
  ) then
    raise foreign_key_violation using message='Book cover must belong to its owner';
  end if;
  return new;
end $$;
revoke execute on function public.reset_check_book_photo() from public;
create trigger check_book_photo before insert or update on public.progress_photos
  for each row execute function public.reset_check_book_photo();

-- A token issued before account removal cannot recreate Storage objects afterward.
drop policy reset_insert on storage.objects;
create policy reset_insert on storage.objects for insert to authenticated
with check (bucket_id='reset-private'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.profiles p where p.user_id=(select auth.uid())));
