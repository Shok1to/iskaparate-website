-- Matches found automatically for "Can't find it?" requests don't always show a price.
-- Staff fill it in before sending options to the buyer. Run once in Supabase → SQL Editor.

alter table public.find_options alter column price drop not null;
