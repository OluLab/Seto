-- Tasks, calendar and savings.
--
-- Every table has a user_id and Row Level Security. Links between tables include
-- user_id as well, because a plain foreign key check ignores RLS: without it, your
-- task could be attached to someone else's goal.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  colour text not null,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  target_pence bigint not null check (target_pence between 1 and 100000000000),
  target_date date,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  notes text not null default '' check (char_length(notes) <= 5000),
  -- A repeating task is one row. This is the date it's next due.
  due_date date,
  due_time time,
  priority smallint not null default 0 check (priority between 0 and 3),
  category_id uuid,
  repeat text not null default 'none' check (repeat in ('none', 'daily', 'weekly', 'monthly')),
  -- The day a monthly task aims for. "The 31st" falls on 28 Feb, then goes back to 31.
  repeat_day smallint check (repeat_day between 1 and 31),
  goal_id uuid,
  amount_pence bigint check (amount_pence between 1 and 100000000000),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, category_id) references public.categories (user_id, id)
    on delete set null (category_id),
  foreign key (user_id, goal_id) references public.goals (user_id, id)
    on delete set null (goal_id),
  check (due_time is null or due_date is not null),
  check (repeat = 'none' or due_date is not null),
  check (repeat <> 'monthly' or repeat_day is not null),
  check (goal_id is null or amount_pence is not null)
);
create index on public.tasks (user_id, due_date) where completed_at is null;
create index on public.tasks (user_id, category_id);
create index on public.tasks (user_id, goal_id);

-- Keeps the title, so history survives when the task itself is deleted.
create table public.task_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  task_id uuid,
  title text not null,
  occurrence_date date,
  completed_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, task_id) references public.tasks (user_id, id)
    on delete set null (task_id)
);
create index on public.task_completions (user_id, completed_at desc);
create index on public.task_completions (user_id, task_id);

create table public.goal_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null,
  -- Whole pence. Deposits are positive, withdrawals negative.
  amount_pence bigint not null
    check (amount_pence <> 0 and amount_pence between -100000000000 and 100000000000),
  date date not null,
  note text not null default '' check (char_length(note) <= 200),
  -- Unique, so ticking a savings task can't log its deposit twice.
  completion_id uuid unique,
  created_at timestamptz not null default now(),
  foreign key (user_id, goal_id) references public.goals (user_id, id) on delete cascade,
  foreign key (user_id, completion_id) references public.task_completions (user_id, id)
    on delete set null (completion_id)
);
create index on public.goal_transactions (user_id, goal_id, date desc);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  notes text not null default '' check (char_length(notes) <= 5000),
  location text not null default '' check (char_length(location) <= 300),
  all_day boolean not null default false,
  -- Clock time, not UTC, so a weekly 9am stays at 9am when the clocks change.
  -- For all-day events both are midnight, and ends_at is the last day itself.
  starts_at timestamp not null,
  ends_at timestamp not null,
  time_zone text not null default 'Europe/London' check (time_zone = 'Europe/London'),
  repeat text not null default 'none'
    check (repeat in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  repeat_until date,
  skipped_dates date[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, id),
  check (ends_at >= starts_at),
  check (not all_day or (starts_at::time = '00:00' and ends_at::time = '00:00')),
  check (repeat_until is null or repeat_until >= starts_at::date)
);
create index on public.events (user_id, starts_at);

create table public.calendar_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  colour text not null,
  hidden boolean not null default false,
  -- Anyone holding the link can read that calendar, so it's encrypted by the server.
  url_encrypted text not null,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

-- A copy of each linked calendar, with repeats already expanded.
create table public.external_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  calendar_link_id uuid not null,
  title text not null,
  location text not null default '',
  -- UK dates of the first and last day. Exact times are empty for all-day events.
  start_date date not null,
  end_date date not null,
  starts_at timestamptz,
  ends_at timestamptz,
  foreign key (user_id, calendar_link_id) references public.calendar_links (user_id, id)
    on delete cascade,
  check (end_date >= start_date),
  check ((starts_at is null) = (ends_at is null))
);
create index on public.external_events (user_id, start_date);
create index on public.external_events (user_id, calendar_link_id);

create table public.feed_tokens (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  token_hash text not null unique,
  token_encrypted text not null,
  created_at timestamptz not null default now()
);

-- Access ---------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['categories', 'goals', 'tasks', 'task_completions',
    'goal_transactions', 'events', 'calendar_links', 'external_events', 'feed_tokens']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "Own rows only" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
-- To change a log entry, delete it and add it again. That keeps the balance check simple.
revoke update on public.goal_transactions from authenticated;

-- A balance is always the sum of its log, so the two can't disagree.
create view public.goal_balances with (security_invoker = true) as
  select g.id as goal_id, g.user_id, coalesce(sum(t.amount_pence), 0)::bigint as balance_pence
  from public.goals g
  left join public.goal_transactions t on t.goal_id = g.id and t.user_id = g.user_id
  group by g.id;
revoke all on public.goal_balances from anon, authenticated;
grant select on public.goal_balances to authenticated;

-- Security definer, because deleting an account in the Supabase dashboard runs as a
-- role that can't read goals. It only ever looks at the goal being changed.
create function public.check_goal_balance() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_goal uuid := coalesce(new.goal_id, old.goal_id);
begin
  -- The lock makes two withdrawals at the same moment take turns.
  perform 1 from public.goals where id = v_goal for update;
  if not found then return null; end if; -- the whole goal is being deleted
  if (select sum(amount_pence) from public.goal_transactions where goal_id = v_goal) < 0 then
    raise exception 'balance_below_zero' using errcode = 'P0001';
  end if;
  return null;
end $$;
create trigger goal_balance after insert or delete on public.goal_transactions
  for each row execute function public.check_goal_balance();

-- Ticking and unticking ------------------------------------------------------
-- Each does two writes that must both happen or neither. They run as the caller,
-- so Row Level Security still applies.

create function public.complete_task(p_task uuid, p_occurrence date, p_next date)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_task public.tasks;
  v_id uuid;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  -- Already ticked, perhaps by a double tap or on another device.
  if v_task.completed_at is not null or v_task.due_date is distinct from p_occurrence then
    return null;
  end if;
  insert into public.task_completions (task_id, title, occurrence_date)
    values (p_task, v_task.title, p_occurrence) returning id into v_id;
  if v_task.repeat = 'none' then
    update public.tasks set completed_at = now() where id = p_task;
  else
    if p_next is null or p_next <= p_occurrence then
      raise exception 'bad_next_date' using errcode = 'P0001';
    end if;
    update public.tasks set due_date = p_next where id = p_task;
  end if;
  return v_id;
end $$;

create function public.undo_completion(p_completion uuid, p_remove_deposit boolean)
returns void language plpgsql set search_path = '' as $$
declare
  v public.task_completions;
begin
  select * into v from public.task_completions where id = p_completion for update;
  if not found then return; end if;
  if p_remove_deposit then
    delete from public.goal_transactions where completion_id = p_completion;
  end if;
  -- Only the latest tick moves the task back. Undoing an old one just corrects history.
  if v.task_id is not null and not exists (
    select 1 from public.task_completions c
    where c.task_id = v.task_id and c.completed_at > v.completed_at
  ) then
    update public.tasks
      set completed_at = null,
          due_date = case when repeat = 'none' then due_date
                          else coalesce(v.occurrence_date, due_date) end
      where id = v.task_id;
  end if;
  delete from public.task_completions where id = p_completion;
end $$;

-- Swaps a linked calendar's events in one go, so you never see it half loaded.
create function public.replace_external_events(p_link uuid, p_events jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  perform 1 from public.calendar_links where id = p_link for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  delete from public.external_events where calendar_link_id = p_link;
  insert into public.external_events
    (calendar_link_id, title, location, start_date, end_date, starts_at, ends_at)
  select p_link, e.title, e.location, e.start_date, e.end_date, e.starts_at, e.ends_at
  from jsonb_to_recordset(p_events) as e(
    title text, location text, start_date date, end_date date,
    starts_at timestamptz, ends_at timestamptz);
  update public.calendar_links
    set last_attempt_at = now(), last_success_at = now(), last_error = null
    where id = p_link;
end $$;

-- Calendar apps can't log in, so this one function runs with the owner's rights
-- (security definer). It takes the secret from the link and returns only that
-- person's events and open tasks. A wrong secret returns null.
create function public.feed_items(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'title', e.title, 'notes', e.notes, 'location', e.location,
        'all_day', e.all_day, 'starts_at', e.starts_at, 'ends_at', e.ends_at,
        'repeat', e.repeat, 'repeat_until', e.repeat_until, 'skipped_dates', e.skipped_dates))
      from public.events e where e.user_id = f.user_id), '[]'),
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'notes', t.notes, 'due_date', t.due_date,
        'due_time', t.due_time, 'repeat', t.repeat, 'repeat_day', t.repeat_day))
      from public.tasks t
      where t.user_id = f.user_id and t.completed_at is null and t.due_date is not null), '[]'))
  from public.feed_tokens f
  where f.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

revoke execute on function public.complete_task, public.undo_completion,
  public.replace_external_events, public.feed_items, public.check_goal_balance
  from public, anon, authenticated;
grant execute on function public.complete_task, public.undo_completion,
  public.replace_external_events to authenticated;
grant execute on function public.feed_items to anon;
