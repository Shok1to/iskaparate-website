-- A short description for each option the search agent finds, shown to the buyer. Run once in Supabase → SQL Editor.

alter table public.find_options add column if not exists details text;
