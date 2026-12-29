-- Private storage bucket for original imported files.
-- The bucket name must match SUPABASE_STORAGE_BUCKET (default: draftly-uploads).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'draftly-uploads',
  'draftly-uploads',
  false,
  2097152,
  array[
    'text/plain',
    'text/markdown',
    'text/x-markdown',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Objects are stored under `<user-id>/<object-key>`, so each user may only
-- write into (and remove from) their own folder.
drop policy if exists "draftly_uploads_insert_own_folder" on storage.objects;
create policy "draftly_uploads_insert_own_folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'draftly-uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "draftly_uploads_select_own_folder" on storage.objects;
create policy "draftly_uploads_select_own_folder"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'draftly-uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "draftly_uploads_delete_own_folder" on storage.objects;
create policy "draftly_uploads_delete_own_folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'draftly-uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
