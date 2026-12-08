-- ============================================================================
-- Pootd — email notifications for direct messages
-- Run after 0022_messages.sql in the Supabase SQL Editor. Safe to re-run.
--
-- Every new message drops one row into `message_email_queue`. The Express
-- service drains that queue: it waits for the conversation to go quiet, then
-- sends **one** email per conversation and recipient, and then stays silent for
-- a cooldown window. A burst of ten messages therefore produces a single email
-- (and a second email only after the cooldown), never one email per message.
--
-- The queue also makes the send exactly-once across a redeploy: the state lives
-- in Postgres, not in the process. Both tables are internal — RLS is on with no
-- policies and only `service_role` can read or write them.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Queue: one row per message that still deserves an email
-- ---------------------------------------------------------------------------

create table if not exists public.message_email_queue (
  message_id uuid primary key references public.messages (id) on delete cascade,
  conversation_id uuid not null
    references public.conversations (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Delivery attempts for the whole batch this row was part of. After three
  -- failures the row is left alone so a dead address cannot loop forever.
  attempts integer not null default 0,
  processed_at timestamptz
);

-- The worker only ever asks for unprocessed rows, oldest first.
create index if not exists message_email_queue_pending_idx
  on public.message_email_queue (created_at)
  where processed_at is null;

-- ---------------------------------------------------------------------------
-- Cooldown: when each recipient last got an email for a conversation
-- ---------------------------------------------------------------------------

create table if not exists public.message_email_sends (
  conversation_id uuid not null
    references public.conversations (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  last_sent_at timestamptz not null default now(),
  primary key (conversation_id, recipient_id)
);

-- ---------------------------------------------------------------------------
-- Every message queues exactly one email candidate for the other side
-- ---------------------------------------------------------------------------

create or replace function public.queue_message_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
begin
  select case
           when c.user_a = new.sender_id then c.user_b
           else c.user_a
         end
  into recipient
  from public.conversations c
  where c.id = new.conversation_id;

  -- Defensive: a message whose sender is not a participant would already have
  -- been rejected by `validate_message_sender`.
  if recipient is null or recipient = new.sender_id then
    return new;
  end if;

  insert into public.message_email_queue (
    message_id,
    conversation_id,
    recipient_id,
    sender_id,
    created_at
  )
  values (
    new.id,
    new.conversation_id,
    recipient,
    new.sender_id,
    new.created_at
  )
  on conflict (message_id) do nothing;

  return new;
end;
$$;

drop trigger if exists messages_queue_email on public.messages;
create trigger messages_queue_email
  after insert on public.messages
  for each row execute function public.queue_message_email();

-- ---------------------------------------------------------------------------
-- Lock the plumbing away from the public API
-- ---------------------------------------------------------------------------

alter table public.message_email_queue enable row level security;
alter table public.message_email_sends enable row level security;

revoke all on public.message_email_queue from public, anon, authenticated;
revoke all on public.message_email_sends from public, anon, authenticated;
revoke all on function public.queue_message_email() from public, anon, authenticated;

-- `service_role` bypasses RLS, so the worker needs no policies and no grants.
