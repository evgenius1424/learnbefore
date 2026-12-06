create table public.records (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind ~ '^[a-z]+$'),
  key text not null check (length(key) between 1 and 200),
  data jsonb not null default '{}',
  updated_at bigint not null default 0,
  deleted boolean not null default false,
  seq bigint not null,
  primary key (user_id, kind, key)
);

create sequence public.records_seq;
create index records_user_seq on public.records (user_id, seq);

alter table public.records enable row level security;
create policy "read own records" on public.records for select to authenticated using (user_id = auth.uid());

revoke all on public.records from anon, authenticated;
grant select on public.records to authenticated;

create function public.push_records(incoming jsonb)
returns setof public.records
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  latest_allowed bigint := (extract(epoch from now()) * 1000)::bigint + 300000;
  item jsonb;
  candidate public.records;
  stored public.records;
  merged public.records;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if jsonb_typeof(incoming) <> 'array' or jsonb_array_length(incoming) > 500 then
    raise exception 'expected an array of at most 500 records' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));

  for item in select value from jsonb_array_elements(incoming) loop
    candidate := row(
      me,
      item ->> 'kind',
      item ->> 'key',
      coalesce(item -> 'data', '{}'),
      least(coalesce((item ->> 'updatedAt')::bigint, 0), latest_allowed),
      coalesce((item ->> 'deleted')::boolean, false),
      0
    );
    if octet_length(candidate.data::text) > 2000000 then
      raise exception 'record %:% is too large', candidate.kind, candidate.key using errcode = '22023';
    end if;

    stored := null;
    select * into stored from public.records r
    where r.user_id = me and r.kind = candidate.kind and r.key = candidate.key;

    merged := case
      when stored.user_id is null then candidate
      when candidate.kind = 'word' then public.merge_word(stored, candidate)
      when candidate.updated_at > stored.updated_at then candidate
      else stored
    end;
    merged.seq := nextval('public.records_seq');

    insert into public.records values (merged.*)
    on conflict (user_id, kind, key) do update
      set data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted, seq = excluded.seq;
    return next merged;
  end loop;
end;
$$;

create function public.pull_records(after bigint, max_rows int default 500)
returns setof public.records
language sql
stable
security invoker
set search_path = ''
as $$
  select * from public.records
  where user_id = auth.uid() and seq > after
  order by seq
  limit least(greatest(max_rows, 1), 1000);
$$;

create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

create function public.word_rank(r public.records)
returns int
language sql
immutable
set search_path = ''
as $$
  select case when r.deleted then 0 when r.data ->> 'state' = 'known' then 2 else 1 end;
$$;

create function public.merge_word(a public.records, b public.records)
returns public.records
language plpgsql
immutable
set search_path = ''
as $$
declare
  latest public.records;
  reviewed public.records;
begin
  latest := case
    when b.updated_at > a.updated_at then b
    when b.updated_at = a.updated_at and public.word_rank(b) > public.word_rank(a) then b
    else a
  end;
  if latest.deleted then
    return latest;
  end if;
  reviewed := case
    when coalesce((b.data ->> 'reviewedAt')::bigint, 0) > coalesce((a.data ->> 'reviewedAt')::bigint, 0) then b
    else a
  end;
  latest.data := (latest.data - 'reviewedAt')
    || jsonb_build_object(
      'date', greatest(coalesce((a.data ->> 'date')::bigint, 0), coalesce((b.data ->> 'date')::bigint, 0)),
      'box', coalesce((reviewed.data ->> 'box')::int, 0)
    )
    || jsonb_strip_nulls(jsonb_build_object('reviewedAt', (reviewed.data ->> 'reviewedAt')::bigint));
  return latest;
end;
$$;

revoke execute on function public.push_records(jsonb), public.pull_records(bigint, int), public.delete_account(),
  public.merge_word(public.records, public.records), public.word_rank(public.records) from public, anon;
grant execute on function public.push_records(jsonb), public.pull_records(bigint, int), public.delete_account() to authenticated;
