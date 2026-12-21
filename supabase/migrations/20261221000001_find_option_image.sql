-- A picture for each option the search agent finds. Run once in Supabase → SQL Editor.

alter table public.find_options add column if not exists image_url text;
