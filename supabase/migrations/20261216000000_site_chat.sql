-- Chat on the website, answered from Messenger.
-- Everything here is private: only the website's server (using the secret key) can read or write it.
-- Run once in Supabase → SQL Editor.

-- One row per visitor who starts a chat
create table if not exists public.chat_sessions (
  id          uuid primary key default gen_random_uuid(),
  number      bigint generated always as identity unique,   -- the "#12" the team sees
  token_hash  text not null unique,                         -- the visitor's secret, stored hashed
  created_at  timestamptz not null default now()
);

-- Every message, from the visitor or from the team
create table if not exists public.chat_messages (
  id          bigint generated always as identity primary key,
  session_id  uuid not null references public.chat_sessions (id) on delete cascade,
  sender      text not null check (sender in ('customer', 'staff')),
  body        text not null check (char_length(body) between 1 and 1000),
  mid         text unique,                                   -- Messenger's id, so a retry isn't saved twice
  created_at  timestamptz not null default now()
);
create index if not exists chat_messages_session_idx on public.chat_messages (session_id, id);

-- Which Messenger alert belongs to which chat, so a reply to the alert goes to the right visitor
create table if not exists public.chat_relays (
  mid         text primary key,
  session_id  uuid not null references public.chat_sessions (id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- The team members who receive chats in Messenger
create table if not exists public.chat_staff (
  psid        text primary key,                              -- their id as seen by the Iskaparate Page
  created_at  timestamptz not null default now()
);

alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_relays   enable row level security;
alter table public.chat_staff    enable row level security;

-- No policies on purpose: the public key can't touch any of this.
revoke all on public.chat_sessions, public.chat_messages, public.chat_relays, public.chat_staff from anon, authenticated;
