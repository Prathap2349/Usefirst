-- UseFirst Optional Cloud Sync Schema (Supabase PostgreSQL)
-- Run this in your Supabase SQL Editor to enable cross-device sync.

create table if not exists public.user_kitchen_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pantry jsonb not null default '[]'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  saved_recipes jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb,
  shopping_list jsonb not null default '[]'::jsonb,
  meal_plan jsonb not null default '[]'::jsonb,
  activity_log jsonb not null default '[]'::jsonb,
  theme_mode text not null default 'system',
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- Type and size constraints
alter table public.user_kitchen_state
  drop constraint if exists chk_pantry_array,
  drop constraint if exists chk_preferences_object,
  drop constraint if exists chk_saved_recipes_array,
  drop constraint if exists chk_history_array,
  drop constraint if exists chk_shopping_list_array,
  drop constraint if exists chk_meal_plan_array,
  drop constraint if exists chk_activity_log_array,
  drop constraint if exists chk_kitchen_state_sizes;

alter table public.user_kitchen_state
  add constraint chk_pantry_array check (jsonb_typeof(pantry) = 'array'),
  add constraint chk_preferences_object check (jsonb_typeof(preferences) = 'object'),
  add constraint chk_saved_recipes_array check (jsonb_typeof(saved_recipes) = 'array'),
  add constraint chk_history_array check (jsonb_typeof(history) = 'array'),
  add constraint chk_shopping_list_array check (jsonb_typeof(shopping_list) = 'array'),
  add constraint chk_meal_plan_array check (jsonb_typeof(meal_plan) = 'array'),
  add constraint chk_activity_log_array check (jsonb_typeof(activity_log) = 'array'),
  add constraint chk_kitchen_state_sizes check (
    pg_column_size(pantry) < 1000000 and
    pg_column_size(preferences) < 1000000 and
    pg_column_size(saved_recipes) < 1000000 and
    pg_column_size(history) < 1000000 and
    pg_column_size(shopping_list) < 1000000 and
    pg_column_size(meal_plan) < 1000000 and
    pg_column_size(activity_log) < 1000000
  );

-- Server-truth updated_at trigger
create or replace function public.set_user_kitchen_state_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_kitchen_state_updated_at on public.user_kitchen_state;
create trigger trg_user_kitchen_state_updated_at
  before insert or update on public.user_kitchen_state
  for each row execute function public.set_user_kitchen_state_updated_at();

alter table public.user_kitchen_state enable row level security;

-- Idempotent strict Row-Level Security: users can only access their own row
drop policy if exists "Users can view their own kitchen state" on public.user_kitchen_state;
create policy "Users can view their own kitchen state"
  on public.user_kitchen_state
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own kitchen state" on public.user_kitchen_state;
create policy "Users can insert their own kitchen state"
  on public.user_kitchen_state
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own kitchen state" on public.user_kitchen_state;
create policy "Users can update their own kitchen state"
  on public.user_kitchen_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own kitchen state" on public.user_kitchen_state;
create policy "Users can delete their own kitchen state"
  on public.user_kitchen_state
  for delete
  using (auth.uid() = user_id);

-- Optimistic concurrency save RPC: increments version server-side and rejects stale writes
create or replace function public.save_kitchen_state(
  expected_version integer,
  payload jsonb
)
returns public.user_kitchen_state
language plpgsql
security invoker
as $$
declare
  uid uuid := auth.uid();
  result_row public.user_kitchen_state;
begin
  if uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  if expected_version is null then
    insert into public.user_kitchen_state (
      user_id, pantry, preferences, saved_recipes, history,
      shopping_list, meal_plan, activity_log, theme_mode, version
    )
    values (
      uid,
      coalesce(payload->'pantry', '[]'::jsonb),
      coalesce(payload->'preferences', '{}'::jsonb),
      coalesce(payload->'saved_recipes', '[]'::jsonb),
      coalesce(payload->'history', '[]'::jsonb),
      coalesce(payload->'shopping_list', '[]'::jsonb),
      coalesce(payload->'meal_plan', '[]'::jsonb),
      coalesce(payload->'activity_log', '[]'::jsonb),
      coalesce(payload->>'theme_mode', 'system'),
      1
    )
    on conflict (user_id) do nothing
    returning * into result_row;

    if result_row.user_id is null then
      raise exception 'VERSION_CONFLICT';
    end if;
    return result_row;
  end if;

  update public.user_kitchen_state
  set
    pantry = coalesce(payload->'pantry', pantry),
    preferences = coalesce(payload->'preferences', preferences),
    saved_recipes = coalesce(payload->'saved_recipes', saved_recipes),
    history = coalesce(payload->'history', history),
    shopping_list = coalesce(payload->'shopping_list', shopping_list),
    meal_plan = coalesce(payload->'meal_plan', meal_plan),
    activity_log = coalesce(payload->'activity_log', activity_log),
    theme_mode = coalesce(payload->>'theme_mode', theme_mode),
    version = version + 1
  where user_id = uid and version = expected_version
  returning * into result_row;

  if result_row.user_id is null then
    raise exception 'VERSION_CONFLICT';
  end if;

  return result_row;
end;
$$;
