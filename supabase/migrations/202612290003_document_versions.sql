-- Optimistic concurrency for collaborative editing.
--
-- Every document carries a monotonic `version` that a trigger increments on
-- each update. Editors send the version they loaded as `baseVersion`; the API
-- adds `.eq("version", baseVersion)` so a stale save matches zero rows and is
-- rejected with 409 instead of overwriting someone else's changes.
--
-- Clients can never set or reset `version` directly: the trigger always derives
-- the new value from the stored row.

alter table public.documents
  add column if not exists version integer not null default 1;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'documents_version_positive'
      and conrelid = 'public.documents'::regclass
  ) then
    alter table public.documents
      add constraint documents_version_positive check (version >= 1);
  end if;
end;
$$;

create or replace function public.bump_document_version()
returns trigger
language plpgsql
as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;

drop trigger if exists documents_bump_version on public.documents;
create trigger documents_bump_version
  before update on public.documents
  for each row execute function public.bump_document_version();
