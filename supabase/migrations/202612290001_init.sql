-- Draftly core schema, indexes, triggers, and Row Level Security.
-- Apply with `supabase db push` or paste into the Supabase SQL editor.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  content jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
    check (jsonb_typeof(content) = 'object'),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version >= 1)
);

create index if not exists documents_owner_updated_idx
  on public.documents (owner_id, updated_at desc);
create index if not exists documents_updated_idx
  on public.documents (updated_at desc);

create table if not exists public.document_shares (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  shared_with_user_id uuid not null references public.profiles(id) on delete cascade,
  permission text not null check (permission in ('viewer', 'editor')),
  created_at timestamptz not null default now(),
  unique (document_id, shared_with_user_id)
);

create index if not exists document_shares_recipient_idx
  on public.document_shares (shared_with_user_id, document_id);
create index if not exists document_shares_document_idx
  on public.document_shares (document_id);

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  file_name text not null,
  file_type text not null,
  file_size bigint not null check (file_size >= 0),
  storage_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists attachments_document_idx on public.attachments (document_id);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists documents_set_updated_at on public.documents;
create trigger documents_set_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- Ownership is deliberately immutable at the database layer: editors may edit
-- title/content, but they can never promote themselves by rewriting owner_id.
create or replace function public.prevent_document_owner_change()
returns trigger
language plpgsql
as $$
begin
  if new.owner_id <> old.owner_id then
    raise exception 'document ownership cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists documents_prevent_owner_change on public.documents;
create trigger documents_prevent_owner_change
  before update on public.documents
  for each row execute function public.prevent_document_owner_change();

-- Create a profile for every Supabase Auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of email, raw_user_meta_data on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Authorization helpers (SECURITY DEFINER avoids recursive RLS evaluation)
-- ---------------------------------------------------------------------------

create or replace function public.is_document_owner(doc_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.documents d
    where d.id = doc_id and d.owner_id = auth.uid()
  );
$$;

create or replace function public.can_view_document(doc_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.documents d
    where d.id = doc_id
      and (
        d.owner_id = auth.uid()
        or exists (
          select 1 from public.document_shares ds
          where ds.document_id = d.id and ds.shared_with_user_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.can_edit_document(doc_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.documents d
    where d.id = doc_id
      and (
        d.owner_id = auth.uid()
        or exists (
          select 1 from public.document_shares ds
          where ds.document_id = d.id
            and ds.shared_with_user_id = auth.uid()
            and ds.permission = 'editor'
        )
      )
  );
$$;

revoke all on function public.is_document_owner(uuid) from public;
revoke all on function public.can_view_document(uuid) from public;
revoke all on function public.can_edit_document(uuid) from public;
grant execute on function public.is_document_owner(uuid) to authenticated;
grant execute on function public.can_view_document(uuid) to authenticated;
grant execute on function public.can_edit_document(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.documents enable row level security;
alter table public.document_shares enable row level security;
alter table public.attachments enable row level security;

-- Profiles: directory is readable by signed-in users so owners/collaborators
-- can be rendered; users may only modify their own row.
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles for select to authenticated
  using (true);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
  on public.profiles for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Documents: owners and invited collaborators can read. Owners and editors can
-- update title/content. Only owners can delete.
drop policy if exists "documents_select_accessible" on public.documents;
create policy "documents_select_accessible"
  on public.documents for select to authenticated
  using (owner_id = auth.uid() or public.can_view_document(id));

drop policy if exists "documents_insert_own" on public.documents;
create policy "documents_insert_own"
  on public.documents for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "documents_update_editable" on public.documents;
create policy "documents_update_editable"
  on public.documents for update to authenticated
  using (owner_id = auth.uid() or public.can_edit_document(id))
  with check (public.can_edit_document(id));

drop policy if exists "documents_delete_own" on public.documents;
create policy "documents_delete_own"
  on public.documents for delete to authenticated
  using (owner_id = auth.uid());

-- Shares: collaborators may see their own share row; only the document owner
-- may list all shares, invite collaborators, or revoke access.
drop policy if exists "document_shares_select_owner_or_recipient" on public.document_shares;
create policy "document_shares_select_owner_or_recipient"
  on public.document_shares for select to authenticated
  using (shared_with_user_id = auth.uid() or public.is_document_owner(document_id));

drop policy if exists "document_shares_insert_owner" on public.document_shares;
create policy "document_shares_insert_owner"
  on public.document_shares for insert to authenticated
  with check (public.is_document_owner(document_id) and shared_with_user_id <> auth.uid());

drop policy if exists "document_shares_delete_owner" on public.document_shares;
create policy "document_shares_delete_owner"
  on public.document_shares for delete to authenticated
  using (public.is_document_owner(document_id));

-- Attachments: readable by anyone who can view the document; inserted by those
-- who can edit it; removable by the owner.
drop policy if exists "attachments_select_viewable" on public.attachments;
create policy "attachments_select_viewable"
  on public.attachments for select to authenticated
  using (public.can_view_document(document_id));

drop policy if exists "attachments_insert_editable" on public.attachments;
create policy "attachments_insert_editable"
  on public.attachments for insert to authenticated
  with check (uploaded_by = auth.uid() and public.can_edit_document(document_id));

drop policy if exists "attachments_delete_owner" on public.attachments;
create policy "attachments_delete_owner"
  on public.attachments for delete to authenticated
  using (public.is_document_owner(document_id));
