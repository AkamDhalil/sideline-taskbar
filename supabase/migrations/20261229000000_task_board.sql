-- Sideline task board schema.
-- Every row belongs to one guest (auth.uid()) and row-level security keeps guests apart.

-- Tables ---------------------------------------------------------------------

create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 5000),
  status      text not null default 'todo'
              check (status in ('todo', 'in_progress', 'in_review', 'done')),
  priority    text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  due_date    date,
  position    double precision not null default 0,  -- order within a column
  created_at  timestamptz not null default now(),
  unique (id, user_id)                             -- target for the composite keys below
);

create table public.members (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  color      text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.labels (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 30),
  color      text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- A task can have several assignees, so this is a join table instead of tasks.assignee_id.
-- The composite keys make it impossible to link a task to another guest's member or label.
create table public.task_assignees (
  task_id   uuid not null,
  member_id uuid not null,
  user_id   uuid not null default auth.uid(),
  primary key (task_id, member_id),
  foreign key (task_id, user_id)   references public.tasks (id, user_id)   on delete cascade,
  foreign key (member_id, user_id) references public.members (id, user_id) on delete cascade
);

create table public.task_labels (
  task_id  uuid not null,
  label_id uuid not null,
  user_id  uuid not null default auth.uid(),
  primary key (task_id, label_id),
  foreign key (task_id, user_id)  references public.tasks (id, user_id)  on delete cascade,
  foreign key (label_id, user_id) references public.labels (id, user_id) on delete cascade
);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null,
  user_id    uuid not null default auth.uid(),
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (task_id, user_id) references public.tasks (id, user_id) on delete cascade
);

-- Written only by the triggers below. Guests can read it but not edit it.
create table public.activity (
  id         bigint generated always as identity primary key,
  task_id    uuid not null,
  user_id    uuid not null,
  kind       text not null,
  detail     jsonb not null default '{}',
  created_at timestamptz not null default now(),
  foreign key (task_id, user_id) references public.tasks (id, user_id) on delete cascade
);

create index tasks_user_idx          on public.tasks (user_id, status, position);
create index members_user_idx        on public.members (user_id);
create index labels_user_idx         on public.labels (user_id);
create index task_assignees_user_idx on public.task_assignees (user_id);
create index task_assignees_member_idx on public.task_assignees (member_id, user_id);
create index task_labels_user_idx    on public.task_labels (user_id);
create index task_labels_label_idx   on public.task_labels (label_id, user_id);
create index comments_task_idx       on public.comments (task_id, created_at);
create index activity_task_idx       on public.activity (task_id, created_at);

-- Activity log ---------------------------------------------------------------

create function public.log_task_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity (task_id, user_id, kind, detail)
    values (new.id, new.user_id, 'created', jsonb_build_object('status', new.status));
    return new;
  end if;

  if new.status <> old.status then
    insert into public.activity (task_id, user_id, kind, detail)
    values (new.id, new.user_id, 'status', jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  if new.title <> old.title then
    insert into public.activity (task_id, user_id, kind, detail)
    values (new.id, new.user_id, 'title', jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.description <> old.description then
    insert into public.activity (task_id, user_id, kind)
    values (new.id, new.user_id, 'description');
  end if;
  if new.priority <> old.priority then
    insert into public.activity (task_id, user_id, kind, detail)
    values (new.id, new.user_id, 'priority', jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  if new.due_date is distinct from old.due_date then
    insert into public.activity (task_id, user_id, kind, detail)
    values (new.id, new.user_id, 'due_date', jsonb_build_object('from', old.due_date, 'to', new.due_date));
  end if;
  return new;
end $$;

create function public.log_link_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  link  jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  tid   uuid := (link ->> 'task_id')::uuid;
  thing text;
begin
  if tg_table_name = 'task_assignees' then
    select m.name into thing from public.members m where m.id = (link ->> 'member_id')::uuid;
  else
    select l.name into thing from public.labels l where l.id = (link ->> 'label_id')::uuid;
  end if;
  -- When the task itself is being deleted there is nothing left to log against.
  insert into public.activity (task_id, user_id, kind, detail)
  select t.id, t.user_id,
         case tg_table_name when 'task_assignees' then 'assignee' else 'label' end
           || case tg_op when 'DELETE' then '_removed' else '_added' end,
         jsonb_build_object('name', thing)
  from public.tasks t where t.id = tid;
  return null;
end $$;

revoke execute on function public.log_task_change() from public, anon, authenticated;
revoke execute on function public.log_link_change() from public, anon, authenticated;

create trigger tasks_activity after insert or update on public.tasks
  for each row execute function public.log_task_change();
create trigger task_assignees_activity after insert or delete on public.task_assignees
  for each row execute function public.log_link_change();
create trigger task_labels_activity after insert or delete on public.task_labels
  for each row execute function public.log_link_change();

-- Row-level security ---------------------------------------------------------
-- Anonymous sign-ins use the `authenticated` role. The `anon` role (no session) gets nothing.

alter table public.tasks          enable row level security;
alter table public.members        enable row level security;
alter table public.labels         enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_labels    enable row level security;
alter table public.comments       enable row level security;
alter table public.activity       enable row level security;

create policy "own tasks" on public.tasks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own members" on public.members for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own labels" on public.labels for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own assignees" on public.task_assignees for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own task labels" on public.task_labels for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own comments" on public.comments for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "read own activity" on public.activity for select to authenticated
  using ((select auth.uid()) = user_id);

-- Grants: only the columns the app writes. user_id and created_at are always set by the database.
revoke all on public.tasks, public.members, public.labels, public.task_assignees,
  public.task_labels, public.comments, public.activity from anon, authenticated;

grant select, delete on public.tasks, public.members, public.labels,
  public.task_assignees, public.task_labels, public.comments to authenticated;
grant select on public.activity to authenticated;
grant insert (title, description, status, priority, due_date, position),
      update (title, description, status, priority, due_date, position)
  on public.tasks to authenticated;
grant insert (name, color) on public.members, public.labels to authenticated;
grant insert (task_id, member_id) on public.task_assignees to authenticated;
grant insert (task_id, label_id)  on public.task_labels to authenticated;
grant insert (task_id, body)      on public.comments to authenticated;
