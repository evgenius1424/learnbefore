create or replace function public.word_born(r public.records)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select coalesce((r.data ->> 'born')::bigint, 0);
$$;

create or replace function public.word_rank(r public.records)
returns int
language sql
immutable
set search_path = ''
as $$
  select case when r.deleted then 0 else 2 end + case when r.data ->> 'state' = 'known' then 1 else 0 end;
$$;

create or replace function public.merge_word(a public.records, b public.records)
returns public.records
language plpgsql
immutable
set search_path = ''
as $$
declare
  latest public.records;
  reviewed public.records;
  dated public.records;
begin
  latest := case
    when b.updated_at > a.updated_at then b
    when b.updated_at = a.updated_at and public.word_rank(b) > public.word_rank(a) then b
    else a
  end;
  reviewed := case
    when (public.word_born(b), coalesce((b.data ->> 'reviewedAt')::bigint, -1), coalesce((b.data ->> 'box')::int, 0))
       > (public.word_born(a), coalesce((a.data ->> 'reviewedAt')::bigint, -1), coalesce((a.data ->> 'box')::int, 0)) then b
    else a
  end;
  dated := case
    when (public.word_born(b), coalesce((b.data ->> 'date')::bigint, 0)) > (public.word_born(a), coalesce((a.data ->> 'date')::bigint, 0)) then b
    else a
  end;
  latest.data := (latest.data - 'reviewedAt' - 'born')
    || jsonb_build_object(
      'date', coalesce((dated.data ->> 'date')::bigint, 0),
      'box', coalesce((reviewed.data ->> 'box')::int, 0)
    )
    || jsonb_strip_nulls(jsonb_build_object(
      'reviewedAt', (reviewed.data ->> 'reviewedAt')::bigint,
      'born', nullif(greatest(public.word_born(a), public.word_born(b)), 0)
    ));
  return latest;
end;
$$;

create or replace function public.push_records(incoming jsonb)
returns setof public.records
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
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
      coalesce((item ->> 'updatedAt')::bigint, 0),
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

revoke execute on function public.word_born(public.records) from public, anon;
