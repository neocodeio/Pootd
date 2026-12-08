/**
 * Emails about new direct messages.
 *
 * A message row is written by the browser straight into Supabase, so the
 * Express service cannot be told about it by the request that created it.
 * Instead a database trigger (`0023_message_emails.sql`) queues one candidate
 * per message, and this worker drains the queue:
 *
 * 1. a row is only considered after the conversation has been quiet for
 *    `MESSAGE_EMAIL_DELAY_SECONDS`, so a burst is one batch, not one email per
 *    message;
 * 2. one email goes to the recipient for the whole batch, and the conversation
 *    is then silent for `MESSAGE_EMAIL_COOLDOWN_MINUTES` — a second burst inside
 *    that window is marked handled without an email;
 * 3. nothing is sent when the recipient has already read those messages, has
 *    muted the sender, or has no confirmed address;
 * 4. state lives in Postgres (`message_email_queue` / `message_email_sends`), so
 *    a redeploy neither re-sends nor loses an email, and the Resend
 *    idempotency key is derived from the newest message id, so two overlapping
 *    instances cannot send twice.
 *
 * `createMessageEmailWorker` takes its store and its sender as arguments so the
 * whole decision table can be exercised without Postgres or Resend.
 */
const config = require('./config')
const { supabase } = require('./supabase')
const { sendMessageEmail } = require('./email')

const MAX_ATTEMPTS = 3
const PENDING_LIMIT = 500
const MAX_EMAILS_PER_TICK = 20
const MAX_QUOTED_MESSAGES = 3
const BETWEEN_SENDS_MS = 600

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function time(value) {
  const parsed = value ? Date.parse(value) : Number.NaN
  return Number.isFinite(parsed) ? parsed : null
}

function compareMessages(a, b) {
  return (
    (time(a.created_at) ?? 0) - (time(b.created_at) ?? 0) ||
    String(a.message_id).localeCompare(String(b.message_id))
  )
}

/** One batch per conversation **and** recipient: both sides can be chatting. */
function groupQueueRows(rows) {
  const groups = new Map()

  for (const row of rows) {
    const key = `${row.conversation_id}:${row.recipient_id}`
    const group = groups.get(key)

    if (group) {
      group.messages.push(row)
      continue
    }

    groups.set(key, {
      conversationId: row.conversation_id,
      recipientId: row.recipient_id,
      senderId: row.sender_id,
      messages: [row],
    })
  }

  for (const group of groups.values()) group.messages.sort(compareMessages)

  return [...groups.values()]
}

/**
 * The production store. Every method maps to one PostgREST call; this is the
 * only place that knows the table names.
 */
function createSupabaseStore(client = supabase) {
  async function one(query) {
    const { data, error } = await query
    if (error) throw error
    return data ?? null
  }

  return {
    async listPending(cutoffIso) {
      const { data, error } = await client
        .from('message_email_queue')
        .select(
          'message_id, conversation_id, recipient_id, sender_id, created_at, attempts',
        )
        .is('processed_at', null)
        .lt('attempts', MAX_ATTEMPTS)
        .lte('created_at', cutoffIso)
        .order('created_at', { ascending: true })
        .limit(PENDING_LIMIT)

      if (error) throw error
      return data ?? []
    },

    async getConversation(conversationId) {
      return one(
        client
          .from('conversations')
          .select(
            'id, user_a, user_b, user_a_last_read_at, user_b_last_read_at',
          )
          .eq('id', conversationId)
          .maybeSingle(),
      )
    },

    async getLastSentAt(conversationId, recipientId) {
      const row = await one(
        client
          .from('message_email_sends')
          .select('last_sent_at')
          .eq('conversation_id', conversationId)
          .eq('recipient_id', recipientId)
          .maybeSingle(),
      )
      return row?.last_sent_at ?? null
    },

    async isMuted(muterId, mutedId) {
      try {
        const row = await one(
          client
            .from('mutes')
            .select('muter_id')
            .eq('muter_id', muterId)
            .eq('muted_id', mutedId)
            .maybeSingle(),
        )
        return Boolean(row)
      } catch (error) {
        // `mutes` is a later migration than messages; a project that has not
        // run it yet must still get message emails rather than crash.
        console.warn('[pootd-mail] mute lookup skipped:', error?.message ?? error)
        return false
      }
    },

    async getProfiles(ids) {
      const { data, error } = await client
        .from('profiles')
        .select('id, username, display_name')
        .in('id', ids)

      if (error) throw error
      return data ?? []
    },

    async getRecipientEmail(userId) {
      const { data, error } = await client.auth.admin.getUserById(userId)
      if (error) throw error
      return data?.user?.email ?? ''
    },

    async getMessageContents(ids) {
      const { data, error } = await client
        .from('messages')
        .select('id, content')
        .in('id', ids)

      if (error) throw error
      return data ?? []
    },

    async markProcessed(ids) {
      if (!ids.length) return
      const { error } = await client
        .from('message_email_queue')
        .update({ processed_at: new Date().toISOString() })
        .in('message_id', ids)

      if (error) throw error
    },

    async bumpAttempts(rows) {
      for (const row of rows) {
        const { error } = await client
          .from('message_email_queue')
          .update({ attempts: (row.attempts ?? 0) + 1 })
          .eq('message_id', row.message_id)

        if (error) throw error
      }
    },

    async recordSend(conversationId, recipientId) {
      const { error } = await client.from('message_email_sends').upsert(
        {
          conversation_id: conversationId,
          recipient_id: recipientId,
          last_sent_at: new Date().toISOString(),
        },
        { onConflict: 'conversation_id,recipient_id' },
      )

      if (error) throw error
    },
  }
}

function recipientReadAt(conversation, recipientId) {
  return recipientId === conversation.user_a
    ? conversation.user_a_last_read_at
    : conversation.user_b_last_read_at
}

/**
 * Builds the worker. `settings` mirrors the config keys so a harness can use
 * seconds instead of minutes; `send` is `sendMessageEmail` in production.
 */
function createMessageEmailWorker({
  store,
  send,
  settings,
  logger = console,
  now = () => Date.now(),
}) {
  const delayMs = settings.delaySeconds * 1000
  const cooldownMs = settings.cooldownMinutes * 60 * 1000
  const origin = String(settings.origin ?? '').replace(/\/+$/, '')
  const limit = settings.maxEmailsPerTick ?? MAX_EMAILS_PER_TICK
  const quoteMax = settings.maxQuotedMessages ?? MAX_QUOTED_MESSAGES
  const gap = settings.betweenSendsMs ?? BETWEEN_SENDS_MS

  async function processGroup(group, { remaining }) {
    const conversation = await store.getConversation(group.conversationId)

    if (!conversation) {
      await store.markProcessed(group.messages.map((row) => row.message_id))
      return { outcome: 'orphan', sent: 0 }
    }

    const readAt = recipientReadAt(conversation, group.recipientId)
    const readTime = time(readAt)

    // Only messages the recipient has not seen yet are worth an email.
    const unread = group.messages.filter((row) => {
      const created = time(row.created_at)
      return readTime === null || created === null || created > readTime
    })

    const allIds = group.messages.map((row) => row.message_id)

    if (!unread.length) {
      await store.markProcessed(allIds)
      return { outcome: 'read', sent: 0 }
    }

    const lastSentAt = await store.getLastSentAt(
      group.conversationId,
      group.recipientId,
    )
    const lastSentTime = time(lastSentAt)

    if (lastSentTime !== null && now() - lastSentTime < cooldownMs) {
      // The in-app notification (and the bell) already covers this burst.
      await store.markProcessed(allIds)
      logger.log(
        `[pootd-mail] message email skipped (cooldown) for ${group.recipientId}`,
      )
      return { outcome: 'cooldown', sent: 0 }
    }

    if (await store.isMuted(group.recipientId, group.senderId)) {
      await store.markProcessed(allIds)
      return { outcome: 'muted', sent: 0 }
    }

    if (remaining <= 0) return { outcome: 'deferred', sent: 0 }

    const profiles = await store.getProfiles([
      group.senderId,
      group.recipientId,
    ])
    const sender = profiles.find((profile) => profile.id === group.senderId)
    const recipient = profiles.find((profile) => profile.id === group.recipientId)

    if (!sender || !recipient) {
      await store.markProcessed(allIds)
      logger.error(
        `[pootd-mail] message email skipped: missing profile for conversation ${group.conversationId}`,
      )
      return { outcome: 'missing-profile', sent: 0 }
    }

    const email = await store.getRecipientEmail(group.recipientId)

    if (!email) {
      await store.markProcessed(allIds)
      logger.error(
        `[pootd-mail] message email skipped: ${group.recipientId} has no address`,
      )
      return { outcome: 'missing-email', sent: 0 }
    }

    const contents = await store.getMessageContents(
      unread.map((row) => row.message_id),
    )
    const contentById = new Map(contents.map((row) => [row.id, row.content]))
    const deliverable = unread.filter((row) =>
      contentById.has(row.message_id),
    )

    if (!deliverable.length) {
      await store.markProcessed(allIds)
      return { outcome: 'missing-content', sent: 0 }
    }

    const newest = deliverable[deliverable.length - 1]

    try {
      await send({
        to: email,
        recipientName: recipient.display_name,
        senderName: sender.display_name,
        senderUsername: sender.username,
        messages: deliverable.slice(-quoteMax).map((row) => ({
          content: contentById.get(row.message_id),
          createdAt: row.created_at,
        })),
        total: deliverable.length,
        url: `${origin}/messages/${group.conversationId}`,
        idempotencyKey: `pootd-message-${newest.message_id}`,
      })
    } catch (error) {
      // Leave the batch pending and retry on the next tick; after three
      // attempts `listPending` stops returning it.
      await store.bumpAttempts(
        unread.map((row) => ({
          message_id: row.message_id,
          attempts: row.attempts,
        })),
      )
      logger.error(
        `[pootd-mail] message email failed for ${email}:`,
        error?.message ?? error,
      )
      return { outcome: 'failed', sent: 0 }
    }

    await store.recordSend(group.conversationId, group.recipientId)
    await store.markProcessed(allIds)
    logger.log(
      `[pootd-mail] message email sent to ${email} (${deliverable.length} message${
        deliverable.length === 1 ? '' : 's'
      })`,
    )
    return { outcome: 'sent', sent: 1 }
  }

  async function runOnce() {
    const cutoff = new Date(now() - delayMs).toISOString()
    const rows = await store.listPending(cutoff)
    const groups = groupQueueRows(rows)
    const summary = {
      pending: rows.length,
      groups: groups.length,
      sent: 0,
      skipped: 0,
      failed: 0,
    }

    let remaining = limit

    for (const group of groups) {
      if (remaining <= 0) break

      const result = await processGroup(group, { remaining })

      if (result.sent) {
        summary.sent += 1
        remaining -= 1
        if (remaining > 0 && gap > 0) await sleep(gap)
      } else if (result.outcome === 'failed') {
        summary.failed += 1
      } else {
        summary.skipped += 1
      }
    }

    return summary
  }

  return { runOnce }
}

const defaultStore = createSupabaseStore()

const defaultWorker = createMessageEmailWorker({
  store: defaultStore,
  send: sendMessageEmail,
  settings: {
    delaySeconds: config.messageEmailDelaySeconds,
    cooldownMinutes: config.messageEmailCooldownMinutes,
    origin: config.appOrigin,
  },
})

let timer = null
let running = false
let schemaWarningShown = false

function isMissingTable(error) {
  return (
    error?.code === 'PGRST205' ||
    /could not find the table/i.test(String(error?.message ?? ''))
  )
}

async function tick() {
  if (running) return null
  running = true

  try {
    const summary = await defaultWorker.runOnce()
    schemaWarningShown = false
    return summary
  } catch (error) {
    if (isMissingTable(error)) {
      // Deployed before the SQL was run: say it once instead of every 20s.
      if (!schemaWarningShown) {
        schemaWarningShown = true
        console.error(
          '[pootd-mail] message emails are paused: run backend/supabase/migrations/0023_message_emails.sql, then NOTIFY pgrst, \'reload schema\';',
        )
      }
      return null
    }

    console.error('[pootd-mail] message email worker tick failed:', error)
    return null
  } finally {
    running = false
  }
}

/** Starts the polling loop; a second call is a no-op. */
function startMessageEmailWorker() {
  if (timer) return

  const intervalMs = config.messageEmailPollSeconds * 1000
  timer = setInterval(() => {
    void tick()
  }, intervalMs)
  timer.unref?.()

  console.log(
    `[pootd-mail] message email worker started (quiet ${config.messageEmailDelaySeconds}s, cooldown ${config.messageEmailCooldownMinutes}min, poll ${config.messageEmailPollSeconds}s)`,
  )

  // Catch up on anything that was queued while the service was restarting.
  const first = setTimeout(() => {
    void tick()
  }, Math.min(intervalMs, 5_000))
  first.unref?.()
}

function stopMessageEmailWorker() {
  if (!timer) return
  clearInterval(timer)
  timer = null
}

module.exports = {
  MAX_ATTEMPTS,
  createMessageEmailWorker,
  createSupabaseStore,
  groupQueueRows,
  runMessageEmailTick: tick,
  startMessageEmailWorker,
  stopMessageEmailWorker,
}
