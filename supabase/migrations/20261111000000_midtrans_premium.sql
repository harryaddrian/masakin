alter table public.users
  add column premium_until timestamptz;

create or replace function public.process_midtrans_notification(
  p_order_id text,
  p_status text,
  p_gross_amount integer,
  p_activate_premium boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  transaction_user_id uuid;
  previous_status text;
begin
  select user_id, status
  into transaction_user_id, previous_status
  from public.transactions
  where id = p_order_id
    and gross_amount = p_gross_amount
  for update;

  if transaction_user_id is null then
    return false;
  end if;

  if previous_status not in ('settlement', 'capture')
    or p_activate_premium
  then
    update public.transactions
    set status = p_status
    where id = p_order_id;
  end if;

  if p_activate_premium
    and previous_status not in ('settlement', 'capture')
  then
    update public.users
    set
      tier = 'premium',
      premium_until = greatest(coalesce(premium_until, now()), now())
        + interval '30 days'
    where id = transaction_user_id;
  end if;

  return true;
end;
$$;

revoke all on function public.process_midtrans_notification(text, text, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.process_midtrans_notification(text, text, integer, boolean)
  to service_role;
