import { supabase } from './supabase'
import type { ConversationSummary, Cursor, Message, Page } from './types'

export const MAX_MESSAGE_LENGTH = 4000
export const MESSAGE_PAGE_SIZE = 30

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

function toIso(value: string): string {
  return new Date(value).toISOString()
}

/** Opens the thread with `otherId`, creating it on first contact. */
export async function startConversation(otherId: string): Promise<string> {
  const { data, error } = await supabase.rpc('start_conversation', {
    p_other_id: otherId,
  })

  throwIfError(error)
  if (!data) throw new Error('تعذّر بدء المحادثة.')
  return data as string
}

export async function getConversations(): Promise<ConversationSummary[]> {
  const { data, error } = await supabase.rpc('get_conversations')

  throwIfError(error)
  return (data ?? []) as ConversationSummary[]
}

export async function getConversation(
  conversationId: string,
): Promise<ConversationSummary | null> {
  const { data, error } = await supabase.rpc('get_conversation', {
    p_conversation_id: conversationId,
  })

  throwIfError(error)
  const rows = (data ?? []) as ConversationSummary[]
  return rows[0] ?? null
}

export async function getUnreadMessageCount(): Promise<number> {
  const { data, error } = await supabase.rpc('get_unread_message_count')

  throwIfError(error)
  return typeof data === 'number' ? data : 0
}

/**
 * One page of a thread, oldest-first inside the page. The cursor always points
 * at the page's oldest row, so the next request walks further back in time.
 */
export async function getMessages(
  conversationId: string,
  options: { cursor?: Cursor | null; limit?: number } = {},
): Promise<Page<Message>> {
  const limit = options.limit ?? MESSAGE_PAGE_SIZE
  const cursor = options.cursor ?? null

  let query = supabase
    .from('messages')
    .select('id, conversation_id, sender_id, content, created_at')
    .eq('conversation_id', conversationId)
    .limit(limit + 1)

  if (cursor) {
    const at = toIso(cursor.created_at)
    query = query.or(
      `created_at.lt.${at},and(created_at.eq.${at},id.lt.${cursor.id})`,
    )
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })

  throwIfError(error)

  const rows = (data ?? []) as Message[]
  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows
  const oldest = page[page.length - 1]

  return {
    items: [...page].reverse(),
    nextCursor:
      hasMore && oldest
        ? { created_at: oldest.created_at, id: oldest.id }
        : null,
  }
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  content: string,
): Promise<Message> {
  const trimmed = content.trim()

  if (!trimmed) throw new Error('اكتب رسالة أولًا.')
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error(`الرسالة تتجاوز ${MAX_MESSAGE_LENGTH} حرف.`)
  }

  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content: trimmed,
    })
    .select('id, conversation_id, sender_id, content, created_at')
    .single()

  throwIfError(error)
  return data as Message
}

/** Clears the thread's unread messages and its collapsed notification. */
export async function markConversationRead(conversationId: string): Promise<void> {
  const { error } = await supabase.rpc('mark_conversation_read', {
    p_conversation_id: conversationId,
  })

  throwIfError(error)
}

/** One line of a message for the inbox list. */
export function messagePreview(content: string, max = 70): string {
  const flat = content.replace(/\s+/g, ' ').trim()
  if (flat.length <= max) return flat

  const cut = flat.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  const clipped = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut
  return `${clipped.trimEnd()}…`
}

const clockFormat = new Intl.DateTimeFormat('ar-SA-u-nu-latn', {
  hour: 'numeric',
  minute: '2-digit',
})

export function formatMessageTime(iso: string): string {
  return clockFormat.format(new Date(iso))
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** «اليوم» / «أمس» / a Gregorian date, in the reader's local time. */
export function messageDayLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const diff = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)

  if (diff === 0) return 'اليوم'
  if (diff === 1) return 'أمس'

  const sameYear = date.getFullYear() === now.getFullYear()
  return new Intl.DateTimeFormat('ar-SA-u-nu-latn-ca-gregory', {
    day: 'numeric',
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date)
}

export interface MessageDayGroup {
  key: string
  label: string
  messages: Message[]
}

/** Splits an ascending thread into day buckets with a label per bucket. */
export function groupMessagesByDay(
  messages: Message[],
  now: Date = new Date(),
): MessageDayGroup[] {
  const groups: MessageDayGroup[] = []

  for (const message of messages) {
    const date = new Date(message.created_at)
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
    const last = groups[groups.length - 1]

    if (last && last.key === key) {
      last.messages.push(message)
      continue
    }

    groups.push({
      key,
      label: messageDayLabel(message.created_at, now),
      messages: [message],
    })
  }

  return groups
}

/**
 * Infinite pages arrive newest-first. The thread reads oldest-first, so the
 * pages are flipped, duplicates at page boundaries are dropped and the result
 * is sorted by time (the id breaks same-millisecond ties).
 */
export function mergeMessagePages(pages: Message[][]): Message[] {
  const seen = new Set<string>()
  const merged: Message[] = []

  for (const page of [...pages].reverse()) {
    for (const message of page) {
      if (seen.has(message.id)) continue
      seen.add(message.id)
      merged.push(message)
    }
  }

  return merged.sort(
    (a, b) =>
      a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
  )
}
