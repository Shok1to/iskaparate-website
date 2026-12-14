-- A public folder for product photos added from the Admin page.
-- Anyone can look at a photo; only staff can add, replace or remove one.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create policy "staff add product photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-photos' and public.is_staff());
create policy "staff change product photos" on storage.objects for update to authenticated
  using (bucket_id = 'product-photos' and public.is_staff());
create policy "staff remove product photos" on storage.objects for delete to authenticated
  using (bucket_id = 'product-photos' and public.is_staff());
