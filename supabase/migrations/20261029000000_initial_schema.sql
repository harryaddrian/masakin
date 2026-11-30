create extension if not exists pgcrypto;

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text unique,
  tier text not null default 'free' check (tier in ('free', 'premium')),
  generation_count integer not null default 0 check (generation_count >= 0),
  last_generated_date timestamptz,
  created_at timestamptz not null default now()
);

create table public.saved_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  recipe_data jsonb not null,
  created_at timestamptz not null default now()
);

create table public.transactions (
  id text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  gross_amount integer not null check (gross_amount > 0),
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create index saved_recipes_user_created_idx
  on public.saved_recipes (user_id, created_at desc);
create index transactions_user_created_idx
  on public.transactions (user_id, created_at desc);

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert or update on auth.users
  for each row execute procedure public.handle_new_auth_user();

alter table public.users enable row level security;
alter table public.saved_recipes enable row level security;
alter table public.transactions enable row level security;

create policy "Users can read their own profile"
  on public.users for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can read their own saved recipes"
  on public.saved_recipes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can save their own recipes"
  on public.saved_recipes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own saved recipes"
  on public.saved_recipes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own transactions"
  on public.transactions for select
  to authenticated
  using ((select auth.uid()) = user_id);

grant select on public.users to authenticated;
grant select, insert, delete on public.saved_recipes to authenticated;
grant select on public.transactions to authenticated;
