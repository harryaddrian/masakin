create or replace function public.consume_free_generation()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  jakarta_today date := (now() at time zone 'Asia/Jakarta')::date;
  resulting_count integer;
begin
  if current_user_id is null then
    return -1;
  end if;

  update public.users
  set
    generation_count = case
      when last_generated_date is null
        or (last_generated_date at time zone 'Asia/Jakarta')::date <> jakarta_today
      then 1
      else generation_count + 1
    end,
    last_generated_date = now()
  where id = current_user_id
    and tier = 'free'
    and (
      last_generated_date is null
      or (last_generated_date at time zone 'Asia/Jakarta')::date <> jakarta_today
      or generation_count < 3
    )
  returning generation_count into resulting_count;

  return coalesce(resulting_count, -1);
end;
$$;

revoke all on function public.consume_free_generation() from public, anon;
grant execute on function public.consume_free_generation() to authenticated;
