\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', id, false)
$$;
create function pg_temp.push(records jsonb) returns setof public.records language sql as $$
  select * from public.push_records(records)
$$;
create function pg_temp.word(wanted text) returns jsonb language sql as $$
  select to_jsonb(r) from public.records r where r.kind = 'word' and r.key = wanted
$$;

set role authenticated;
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');

-- first push stores the record as sent
select count(*) from pg_temp.push('[{"kind":"word","key":"en:trudge","updatedAt":100,
  "data":{"lemma":"trudge","language":"en","state":"seen","date":100,"box":0}}]');
do $$ begin
  assert (pg_temp.word('en:trudge') -> 'data' ->> 'state') = 'seen', 'first push stores';
end $$;

-- later updatedAt wins state, later reviewedAt wins box, date is the max
select count(*) from pg_temp.push('[{"kind":"word","key":"en:trudge","updatedAt":200,
  "data":{"lemma":"trudge","language":"en","state":"known","date":50,"box":0}}]');
select count(*) from pg_temp.push('[{"kind":"word","key":"en:trudge","updatedAt":150,
  "data":{"lemma":"trudge","language":"en","state":"seen","date":90,"box":3,"reviewedAt":180}}]');
do $$ declare w jsonb := pg_temp.word('en:trudge'); begin
  assert w -> 'data' ->> 'state' = 'known', 'later updatedAt wins state';
  assert (w -> 'data' ->> 'box')::int = 3, 'later reviewedAt wins box';
  assert (w -> 'data' ->> 'reviewedAt')::bigint = 180, 'reviewedAt follows box';
  assert (w -> 'data' ->> 'date')::bigint = 100, 'date is the later one';
  assert (w ->> 'updated_at')::bigint = 200, 'updated_at of the winner';
end $$;

-- ties: known beats seen beats deleted
select count(*) from pg_temp.push('[{"kind":"word","key":"en:tie","updatedAt":10,"deleted":true,"data":{"state":"seen","date":1,"box":0}}]');
select count(*) from pg_temp.push('[{"kind":"word","key":"en:tie","updatedAt":10,"data":{"state":"seen","date":1,"box":0}}]');
do $$ begin
  assert not (pg_temp.word('en:tie') ->> 'deleted')::boolean, 'seen beats deleted on a tie';
end $$;
select count(*) from pg_temp.push('[{"kind":"word","key":"en:tie","updatedAt":10,"data":{"state":"known","date":1,"box":0}}]');
select count(*) from pg_temp.push('[{"kind":"word","key":"en:tie","updatedAt":10,"data":{"state":"seen","date":1,"box":0}}]');
do $$ begin
  assert pg_temp.word('en:tie') -> 'data' ->> 'state' = 'known', 'known beats seen on a tie';
end $$;

-- a later tombstone wins and stays whole
select count(*) from pg_temp.push('[{"kind":"word","key":"en:trudge","updatedAt":300,"deleted":true,
  "data":{"lemma":"trudge","language":"en","state":"seen","date":100,"box":0}}]');
select count(*) from pg_temp.push('[{"kind":"word","key":"en:trudge","updatedAt":250,
  "data":{"lemma":"trudge","language":"en","state":"known","date":400,"box":5,"reviewedAt":400}}]');
do $$ declare w jsonb := pg_temp.word('en:trudge'); begin
  assert (w ->> 'deleted')::boolean, 'later tombstone wins';
  assert (w -> 'data' ->> 'box')::int = 0, 'tombstone keeps its own fields';
end $$;

-- other kinds: later updatedAt wins, a tie keeps the stored copy
select count(*) from pg_temp.push('[{"kind":"setting","key":"level","updatedAt":10,"data":{"value":"comfortable"}}]');
select count(*) from pg_temp.push('[{"kind":"setting","key":"level","updatedAt":5,"data":{"value":"gettingBy"}}]');
select count(*) from pg_temp.push('[{"kind":"setting","key":"level","updatedAt":10,"data":{"value":"almostFluent"}}]');
do $$ begin
  assert (select data ->> 'value' from public.records where kind = 'setting') = 'comfortable', 'later wins, tie keeps stored';
end $$;
select count(*) from pg_temp.push('[{"kind":"setting","key":"level","updatedAt":11,"data":{"value":"almostFluent"}}]');
do $$ begin
  assert (select data ->> 'value' from public.records where kind = 'setting') = 'almostFluent', 'later setting wins';
end $$;

-- a clock far in the future is clamped
select count(*) from pg_temp.push('[{"kind":"book","key":"b1","updatedAt":99999999999999,"data":{"title":"Far"}}]');
do $$ begin
  assert (select updated_at from public.records where kind = 'book') < (extract(epoch from now()) * 1000)::bigint + 400000, 'future clamped';
end $$;

-- push returns merged rows, pull pages by seq
do $$ declare n int; last bigint; begin
  select count(*) into n from public.pull_records(0);
  assert n = 4, 'pull returns every record once';
  select max(seq) into last from public.pull_records(0, 2);
  select count(*) into n from public.pull_records(last);
  assert n = 2, 'cursor pages the rest';
  select count(*) into n from public.pull_records((select max(seq) from public.records));
  assert n = 0, 'nothing past the newest';
end $$;

-- another reader sees nothing of the first
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000b');
do $$ declare n int; begin
  select count(*) into n from public.records;
  assert n = 0, 'rls hides other readers';
  select count(*) into n from public.pull_records(0);
  assert n = 0, 'pull hides other readers';
end $$;
select count(*) from pg_temp.push('[{"kind":"word","key":"en:trudge","updatedAt":1,"data":{"state":"seen","date":1,"box":0}}]');

-- direct writes are refused
do $$ begin
  begin
    insert into public.records values ('00000000-0000-0000-0000-00000000000b', 'word', 'en:x', '{}', 0, false, 0);
    assert false, 'insert should fail';
  exception when insufficient_privilege then null;
  end;
end $$;

-- signed out pushes are refused
select pg_temp.sign_in('');
do $$ begin
  begin
    perform public.push_records('[]');
    assert false, 'push without user should fail';
  exception when insufficient_privilege then null;
  end;
end $$;

-- delete_account removes only the caller
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');
select public.delete_account();
reset role;
do $$ begin
  assert (select count(*) from public.records where user_id = '00000000-0000-0000-0000-00000000000a') = 0, 'own rows deleted';
  assert (select count(*) from public.records where user_id = '00000000-0000-0000-0000-00000000000b') = 1, 'other rows kept';
end $$;

select 'all record tests passed';
