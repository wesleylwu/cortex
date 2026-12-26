create table public.study_libraries (
  owner uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null,
  library jsonb not null
);
alter table public.study_libraries enable row level security;
revoke all on public.study_libraries from anon, authenticated;
grant select, insert, update on public.study_libraries to service_role;

-- Lock even the first write for an account. A stale device must fetch and merge again.
create function public.study_library(student uuid, expected bigint, replacement jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  current_revision bigint;
  snapshot jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(student::text, 0));
  select revision, library into current_revision, snapshot
    from public.study_libraries where owner = student;
  current_revision := coalesce(current_revision, 0);
  if replacement is not null then
    if expected is distinct from current_revision then return null; end if;
    current_revision := current_revision + 1;
    snapshot := replacement;
    insert into public.study_libraries values (student, current_revision, snapshot)
    on conflict (owner) do update set revision = excluded.revision, library = excluded.library;
  end if;
  return jsonb_build_object('revision',current_revision,'library',snapshot);
end $$;
revoke execute on function public.study_library from public, anon, authenticated;
grant execute on function public.study_library to service_role;
