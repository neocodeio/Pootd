-- ============================================================================
-- Pootd — direct messages
-- Run after 0021_profile_city.sql in the Supabase SQL Editor. Safe to re-run.
--
-- One private thread per pair of members (`user_a < user_b`, so the pair is
-- canonical and a unique index makes it impossible to open two threads for the
-- same two people). A thread is created through `start_conversation`, messages
-- are inserted directly (RLS checks the sender is a participant), and every
-- message creates — or refreshes — one `message` notification for the other
-- side. The notification collapses per (recipient, actor, conversation), so a
-- long chat shows one unread row instead of hundreds.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  user_a_last_read_at timestamptz,
  user_b_last_read_at timestamptz,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint conversations_no_self check (user_a <> user_b),
  constraint conversations_ordered check (user_a < user_b)
);

create unique index if not exists conversations_pair_idx
  on public.conversations (user_a, user_b);

create index if not exists conversations_user_a_idx
  on public.conversations (user_a, last_message_at desc);

create index if not exists conversations_user_b_idx
  on public.conversations (user_b, last_message_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null
    references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  content text not null
    check (char_length(btrim(content)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_idx
  on public.messages (conversation_id, created_at desc, id desc);

-- ---------------------------------------------------------------------------
-- Notification plumbing
-- ---------------------------------------------------------------------------

alter table public.notifications
  add column if not exists conversation_id uuid
    references public.conversations (id) on delete cascade;

create index if not exists notifications_conversation_idx
  on public.notifications (conversation_id)
  where conversation_id is not null;

-- One notification per (recipient, actor, conversation): a chat bumps its row
-- instead of stacking a new one per message.
create unique index if not exists notifications_message_once_idx
  on public.notifications (recipient_id, actor_id, conversation_id)
  where type = 'message';

alter table public.notifications
  drop constraint if exists notifications_check;

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_check
  check (type in ('like', 'comment', 'follow', 'mention', 'reply', 'message'));

-- ---------------------------------------------------------------------------
-- Membership helper (used by RLS and the RPCs)
-- ---------------------------------------------------------------------------

create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversations c
    where c.id = p_conversation_id
      and auth.uid() in (c.user_a, c.user_b)
  );
$$;

-- ---------------------------------------------------------------------------
-- Message validation, rate limit, thread touch and notification
-- ---------------------------------------------------------------------------

create or replace function public.validate_message_sender()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.conversations c
    where c.id = new.conversation_id
      and new.sender_id in (c.user_a, c.user_b)
  ) then
    raise exception 'ما تقدر ترسل رسالة في هالمحادثة.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create or replace function public.enforce_message_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent integer;
begin
  select count(*) into recent
  from public.messages m
  where m.sender_id = new.sender_id
    and m.created_at > now() - interval '5 minutes';

  if recent >= 60 then
    raise exception 'تمهّل قليلًا: تقدر ترسل 60 رسالة كل 5 دقائق.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;

  return new;
end;
$$;

create or replace function public.notify_on_message()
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

  if recipient is null then
    return new;
  end if;

  insert into public.notifications (
    recipient_id,
    actor_id,
    type,
    post_id,
    comment_id,
    conversation_id
  )
  values (
    recipient,
    new.sender_id,
    'message',
    null,
    null,
    new.conversation_id
  )
  on conflict (recipient_id, actor_id, conversation_id) where type = 'message'
  do update
  set created_at = excluded.created_at,
      read_at = null;

  return new;
end;
$$;

drop trigger if exists messages_validate_sender on public.messages;
create trigger messages_validate_sender
  before insert on public.messages
  for each row execute function public.validate_message_sender();

drop trigger if exists messages_rate_limit on public.messages;
create trigger messages_rate_limit
  before insert on public.messages
  for each row execute function public.enforce_message_rate_limit();

drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation_on_message();

drop trigger if exists messages_notify_recipient on public.messages;
create trigger messages_notify_recipient
  after insert on public.messages
  for each row execute function public.notify_on_message();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.conversations enable row level security;

drop policy if exists "Members read their conversations" on public.conversations;
create policy "Members read their conversations"
  on public.conversations for select
  to authenticated
  using (auth.uid() in (user_a, user_b));

alter table public.messages enable row level security;

drop policy if exists "Members read their messages" on public.messages;
create policy "Members read their messages"
  on public.messages for select
  to authenticated
  using (public.is_conversation_member(conversation_id));

drop policy if exists "Members send their messages" on public.messages;
create policy "Members send their messages"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id)
  );

revoke all on public.conversations from anon, authenticated;
grant select on public.conversations to authenticated;

revoke all on public.messages from anon, authenticated;
grant select, insert on public.messages to authenticated;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Returns the existing thread between the caller and `p_other_id`, creating it
-- on first contact. The pair is normalised so both directions land on the same
-- row.
create or replace function public.start_conversation(p_other_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
  low uuid;
  high uuid;
  conversation_id uuid;
begin
  if viewer is null then
    raise exception 'لازم تسجّل الدخول أولًا.'
      using errcode = 'insufficient_privilege';
  end if;

  if p_other_id is null or p_other_id = viewer then
    raise exception 'اختر عضوًا آخر لتبدأ المحادثة.'
      using errcode = 'check_violation';
  end if;

  if not exists (
    select 1 from public.profiles p where p.id = p_other_id
  ) then
    raise exception 'العضو غير موجود.'
      using errcode = 'check_violation';
  end if;

  low := least(viewer, p_other_id);
  high := greatest(viewer, p_other_id);

  insert into public.conversations (user_a, user_b)
  values (low, high)
  on conflict (user_a, user_b) do nothing;

  select c.id into conversation_id
  from public.conversations c
  where c.user_a = low
    and c.user_b = high;

  return conversation_id;
end;
$$;

-- One row per thread, with the peer's profile fields, the last message and the
-- caller's unread count.
create or replace function public.get_conversations()
returns table (
  conversation_id uuid,
  peer_id uuid,
  peer_username text,
  peer_display_name text,
  peer_avatar_url text,
  last_message text,
  last_message_at timestamptz,
  last_sender_id uuid,
  unread_count integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    m.content,
    coalesce(m.created_at, c.last_message_at),
    m.sender_id,
    (
      select count(*)::integer
      from public.messages um
      where um.conversation_id = c.id
        and um.sender_id <> auth.uid()
        and um.created_at > coalesce(
          case
            when c.user_a = auth.uid() then c.user_a_last_read_at
            else c.user_b_last_read_at
          end,
          '-infinity'::timestamptz
        )
    )
  from public.conversations c
  join public.profiles p
    on p.id = case
                when c.user_a = auth.uid() then c.user_b
                else c.user_a
              end
  left join lateral (
    select mm.content, mm.created_at, mm.sender_id
    from public.messages mm
    where mm.conversation_id = c.id
    order by mm.created_at desc, mm.id desc
    limit 1
  ) m on true
  where auth.uid() is not null
    and auth.uid() in (c.user_a, c.user_b)
  order by coalesce(m.created_at, c.last_message_at) desc;
$$;

create or replace function public.get_conversation(p_conversation_id uuid)
returns table (
  conversation_id uuid,
  peer_id uuid,
  peer_username text,
  peer_display_name text,
  peer_avatar_url text,
  last_message text,
  last_message_at timestamptz,
  last_sender_id uuid,
  unread_count integer
)
language sql
stable
security definer
set search_path = public
as $$
  select *
  from public.get_conversations() gc
  where gc.conversation_id = p_conversation_id;
$$;

create or replace function public.get_unread_message_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(count(*)::integer, 0)
  from public.messages m
  join public.conversations c on c.id = m.conversation_id
  where auth.uid() is not null
    and auth.uid() in (c.user_a, c.user_b)
    and m.sender_id <> auth.uid()
    and m.created_at > coalesce(
      case
        when c.user_a = auth.uid() then c.user_a_last_read_at
        else c.user_b_last_read_at
      end,
      '-infinity'::timestamptz
    );
$$;

-- Opening a thread clears its unread messages and its one collapsed
-- notification in a single definer call.
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null then
    raise exception 'لازم تسجّل الدخول أولًا.'
      using errcode = 'insufficient_privilege';
  end if;

  if not exists (
    select 1
    from public.conversations c
    where c.id = p_conversation_id
      and viewer in (c.user_a, c.user_b)
  ) then
    raise exception 'المحادثة غير موجودة.'
      using errcode = 'check_violation';
  end if;

  update public.conversations c
  set user_a_last_read_at =
        case when c.user_a = viewer then now() else c.user_a_last_read_at end,
      user_b_last_read_at =
        case when c.user_b = viewer then now() else c.user_b_last_read_at end
  where c.id = p_conversation_id;

  update public.notifications n
  set read_at = now()
  where n.recipient_id = viewer
    and n.type = 'message'
    and n.conversation_id = p_conversation_id
    and n.read_at is null;
end;
$$;

revoke all on function public.is_conversation_member(uuid) from public, anon, authenticated;
grant execute on function public.is_conversation_member(uuid) to authenticated;

revoke all on function public.validate_message_sender() from public, anon, authenticated;
revoke all on function public.enforce_message_rate_limit() from public, anon, authenticated;
revoke all on function public.touch_conversation_on_message() from public, anon, authenticated;
revoke all on function public.notify_on_message() from public, anon, authenticated;

revoke all on function public.start_conversation(uuid) from public, anon, authenticated;
revoke all on function public.get_conversations() from public, anon, authenticated;
revoke all on function public.get_conversation(uuid) from public, anon, authenticated;
revoke all on function public.get_unread_message_count() from public, anon, authenticated;
revoke all on function public.mark_conversation_read(uuid) from public, anon, authenticated;

grant execute on function public.start_conversation(uuid) to authenticated;
grant execute on function public.get_conversations() to authenticated;
grant execute on function public.get_conversation(uuid) to authenticated;
grant execute on function public.get_unread_message_count() to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

-- Threads and messages emit changes so an open inbox and an open thread update
-- without a reload. Guarded, so re-running is harmless.
do $$
declare
  target text;
begin
  foreach target in array array['conversations', 'messages']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = target
    ) then
      execute format('alter publication supabase_realtime add table public.%I', target);
    end if;
  end loop;
end;
$$;
