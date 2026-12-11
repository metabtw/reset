create function public.reset_save_profile(p jsonb, defaults jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare candidate jsonb;
declare revision jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  insert into public.profiles (data) values (p)
    on conflict (user_id) do update set data=excluded.data;
  for candidate in select value from jsonb_array_elements(defaults->'parameters') loop
    if candidate->>'template' is null then continue; end if;
    if not exists(select 1 from public.tracking_parameters t where t.user_id=auth.uid() and t.data->>'template'=candidate->>'template') then
      select value into revision from jsonb_array_elements(defaults->'rules') where value->>'parameterId'=candidate->>'id';
      perform public.reset_save_parameter(candidate,revision);
    end if;
  end loop;
end $$;
revoke execute on function public.reset_save_profile(jsonb,jsonb) from public, anon;
grant execute on function public.reset_save_profile(jsonb,jsonb) to authenticated;
