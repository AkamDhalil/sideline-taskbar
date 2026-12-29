-- Proves guests cannot see or touch each other's data. Any failure raises and stops psql.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values
  ('aaaaaaaa-0000-0000-0000-000000000000'), ('bbbbbbbb-0000-0000-0000-000000000000');

create function pg_temp.must_fail(label text, stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then raise notice 'ok   % (%)', label, sqlerrm; return; end;
  raise exception 'FAIL %', label;
end $$;
create function pg_temp.must(label text, ok boolean) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAIL %', label; end if;
  raise notice 'ok   %', label;
end $$;

-- Guest A
set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
insert into tasks (title) values ('A task');
insert into members (name, color) values ('Ana', '#112233');
insert into labels (name, color) values ('Bug', '#112233');
insert into task_assignees (task_id, member_id) select t.id, m.id from tasks t, members m;
insert into task_labels (task_id, label_id) select t.id, l.id from tasks t, labels l;
insert into comments (task_id, body) select id, 'hello' from tasks;
update tasks set status = 'in_progress', due_date = '2027-01-05';
select set_config('t.task', id::text, true) from tasks;
select set_config('t.member', id::text, true) from members;
select pg_temp.must('user_id is filled in from the session',
  (select user_id = auth.uid() from tasks));
select pg_temp.must('activity is logged by the database',
  (select array_agg(kind order by id) = '{created,assignee_added,label_added,status,due_date}' from activity));
select pg_temp.must_fail('A cannot forge user_id',
  $$insert into tasks (title, user_id) values ('x', 'bbbbbbbb-0000-0000-0000-000000000000')$$);
select pg_temp.must_fail('A cannot write activity',
  $$insert into activity (task_id, user_id, kind) select id, user_id, 'fake' from tasks$$);
select pg_temp.must_fail('A cannot erase activity', 'delete from activity');
select pg_temp.must_fail('blank titles are rejected', $$insert into tasks (title) values ('   ')$$);
select pg_temp.must_fail('unknown statuses are rejected', $$update tasks set status = 'blocked'$$);

-- Guest B
set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000000';
select pg_temp.must('B sees none of A''s rows',
  (select count(*) from tasks) + (select count(*) from members) + (select count(*) from labels)
  + (select count(*) from task_assignees) + (select count(*) from task_labels)
  + (select count(*) from comments) + (select count(*) from activity) = 0);
update tasks set title = 'hacked';
delete from tasks;
insert into tasks (title) values ('B task');
select pg_temp.must_fail('B cannot comment on A''s task',
  $$insert into comments (task_id, body) values (current_setting('t.task')::uuid, 'hi')$$);
select pg_temp.must_fail('B cannot assign A''s member to B''s task',
  $$insert into task_assignees (task_id, member_id) select id, current_setting('t.member')::uuid from tasks$$);

-- No session at all
set local role anon;
select pg_temp.must_fail('no session, no reads', 'select * from tasks');

-- Back to guest A
set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
select pg_temp.must('A''s task survived B', (select title = 'A task' from tasks));
delete from members;
select pg_temp.must('deleting a member unassigns them and logs it',
  (select count(*) = 0 from task_assignees)
  and exists (select from activity where kind = 'assignee_removed'));
delete from tasks;
select pg_temp.must('deleting a task removes its comments and activity',
  (select count(*) from comments) + (select count(*) from activity) = 0);
rollback;
