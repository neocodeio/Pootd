import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import {
  ArrowRight01Icon,
  Loading03Icon,
  SentIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { EmptyState } from '@/components/empty-state'
import { UserAvatar } from '@/components/user-avatar'
import { VerifiedBadge } from '@/components/verified-badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/use-auth'
import {
  useMarkConversationRead,
  useSendMessage,
} from '@/hooks/use-mutations'
import { useConversation, useMessages } from '@/hooks/use-pootd'
import {
  formatMessageTime,
  groupMessagesByDay,
  MAX_MESSAGE_LENGTH,
  mergeMessagePages,
} from '@/lib/messages'
import { cn } from '@/lib/utils'
import { isVerified } from '@/lib/verified'

function ThreadSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="size-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <div className="space-y-3 pt-4">
        <Skeleton className="h-12 w-2/3 rounded-2xl" />
        <Skeleton className="ms-auto h-12 w-1/2 rounded-2xl" />
        <Skeleton className="h-20 w-3/4 rounded-2xl" />
        <Skeleton className="ms-auto h-12 w-2/5 rounded-2xl" />
      </div>
    </div>
  )
}

export function ConversationPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const conversation = useConversation(id)
  const messagesQuery = useMessages(id)
  const send = useSendMessage(id ?? '')
  const markRead = useMarkConversationRead()
  const [draft, setDraft] = useState('')
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const lastCount = useRef(0)
  const lastConversation = useRef<string | null>(null)
  const markReadRef = useRef(markRead.mutate)
  // Set when the member sends, so the thread scrolls to the new bubble once the
  // refreshed page actually contains it.
  const scrollToBottom = useRef(false)

  const messages = useMemo(
    () =>
      mergeMessagePages(
        (messagesQuery.data?.pages ?? []).map((page) => page.items),
      ),
    [messagesQuery.data],
  )

  const unread = conversation.data?.unread_count ?? 0

  useEffect(() => {
    markReadRef.current = markRead.mutate
  }, [markRead.mutate])

  // Opening a thread (and every message that lands while it is open) clears
  // the unread counter and the collapsed notification. The guard on `unread`
  // stops this from looping once the RPC has refreshed the summary.
  useEffect(() => {
    if (id && unread > 0) markReadRef.current(id)
  }, [id, unread])

  useEffect(() => {
    if (messages.length === 0) return

    const changedConversation = lastConversation.current !== id
    const forced = scrollToBottom.current
    const nearBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 240

    scrollToBottom.current = false

    if (forced || changedConversation || lastCount.current === 0 || nearBottom) {
      bottomRef.current?.scrollIntoView({
        block: 'end',
        behavior: forced ? 'smooth' : 'auto',
      })
    }

    lastConversation.current = id ?? null
    lastCount.current = messages.length
  }, [id, messages.length])

  if (!id) return <Navigate to="/messages" replace />

  function submit() {
    const content = draft.trim()
    if (!id || !content || send.isPending) return

    send.mutate(content, {
      onSuccess: () => {
        setDraft('')
        // The refetch has not landed yet, so the effect scrolls when it does.
        scrollToBottom.current = true
      },
      onError: (error) => toast.error(error.message),
    })
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing) return
    event.preventDefault()
    submit()
  }

  if (conversation.isLoading || messagesQuery.isLoading) {
    return <ThreadSkeleton />
  }

  if (conversation.error) {
    return (
      <EmptyState
        title="تعذّر تحميل المحادثة"
        description={conversation.error.message}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void conversation.refetch()}
          >
            حاول مرة ثانية
          </Button>
        }
      />
    )
  }

  if (!conversation.data) {
    return (
      <EmptyState
        title="المحادثة غير موجودة"
        description="يمكن الرابط قديم أو ما عندك صلاحية لهالمحادثة."
        action={
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <Link to="/messages">الرجوع إلى الرسائل</Link>
          </Button>
        }
      />
    )
  }

  const peer = {
    display_name: conversation.data.peer_display_name,
    username: conversation.data.peer_username,
    avatar_url: conversation.data.peer_avatar_url,
  }
  const groups = groupMessagesByDay(messages)
  const canSend = Boolean(draft.trim()) && !send.isPending

  return (
    <div className="flex min-h-[calc(100svh-11rem)] flex-col lg:min-h-[calc(100svh-6rem)]">
      <header className="bleed-x gutter-x sticky top-16 z-20 flex items-center gap-3 border-b border-border/70 bg-background/85 py-3 backdrop-blur-xl lg:top-0">
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          className="rounded-full text-muted-foreground"
        >
          <Link to="/messages" aria-label="رجوع إلى الرسائل">
            <HugeiconsIcon icon={ArrowRight01Icon} />
          </Link>
        </Button>

        <UserAvatar profile={peer} className="size-10" />

        <div className="min-w-0 flex-1">
          <Link
            to={`/u/${peer.username}`}
            className="flex min-w-0 items-center gap-1 text-sm font-semibold transition-colors hover:underline"
          >
            <span dir="auto" className="truncate">
              {peer.display_name}
            </span>
            {isVerified(peer.username) ? (
              <VerifiedBadge size="sm" username={peer.username} />
            ) : null}
          </Link>
          <span
            dir="ltr"
            className="block truncate text-end text-xs text-muted-foreground"
          >
            @{peer.username}
          </span>
        </div>
      </header>

      {messagesQuery.error ? (
        <EmptyState
          title="تعذّر تحميل الرسائل"
          description={messagesQuery.error.message}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void messagesQuery.refetch()}
            >
              حاول مرة ثانية
            </Button>
          }
        />
      ) : (
        <div className="flex flex-1 flex-col justify-end pt-4">
          {messagesQuery.hasNextPage ? (
            <div className="pb-3 text-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void messagesQuery.fetchNextPage()}
                disabled={messagesQuery.isFetchingNextPage}
                className="rounded-full px-4 text-xs text-muted-foreground hover:text-foreground"
              >
                {messagesQuery.isFetchingNextPage ? (
                  <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
                ) : null}
                عرض الرسائل الأقدم
              </Button>
            </div>
          ) : null}

          {messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              ابدأ المحادثة بأول رسالة.
            </p>
          ) : (
            <div className="space-y-4">
              {groups.map((group) => (
                <div key={group.key}>
                  <div className="mb-3 flex items-center gap-3 text-[11px] text-muted-foreground">
                    <span className="h-px flex-1 bg-border/70" />
                    <span>{group.label}</span>
                    <span className="h-px flex-1 bg-border/70" />
                  </div>

                  <div className="space-y-1.5">
                    {group.messages.map((message, index) => {
                      const mine = message.sender_id === user?.id
                      const next = group.messages[index + 1]
                      const lastInRun =
                        !next || next.sender_id !== message.sender_id

                      return (
                        <div
                          key={message.id}
                          className={cn(
                            'flex items-end gap-2',
                            mine ? 'justify-end' : 'justify-start',
                          )}
                        >
                          {!mine ? (
                            <div className="w-7 shrink-0">
                              {lastInRun ? (
                                <UserAvatar
                                  profile={peer}
                                  className="size-7"
                                />
                              ) : null}
                            </div>
                          ) : null}

                          <div
                            className={cn(
                              'flex max-w-[85%] flex-col sm:max-w-[75%]',
                              mine ? 'items-end' : 'items-start',
                            )}
                          >
                            <div
                              dir="auto"
                              className={cn(
                                'whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-7',
                                mine
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-secondary text-foreground',
                              )}
                            >
                              {message.content}
                            </div>

                            {lastInRun ? (
                              <span
                                className="mt-1 px-1 text-[10px] text-muted-foreground"
                                title={new Date(
                                  message.created_at,
                                ).toLocaleString('ar-SA-u-nu-latn')}
                              >
                                {formatMessageTime(message.created_at)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {messagesQuery.error ? null : (
        <div className="sticky bottom-[calc(4.625rem+env(safe-area-inset-bottom))] z-10 mt-6 bg-background/95 pb-2 pt-2 backdrop-blur lg:bottom-0">
          <div className="rounded-2xl border border-border bg-card p-2 transition-colors focus-within:border-foreground/20">
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="اكتب رسالة…"
              aria-label="نص الرسالة"
              dir="auto"
              className="max-h-40 min-h-10 resize-none border-0 bg-transparent px-1 py-2 text-[15px] leading-7 shadow-none focus-visible:ring-0"
            />

            <div className="mt-1 flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {draft.length}/{MAX_MESSAGE_LENGTH}
              </span>
              <div className="flex items-center gap-3">
                <span className="hidden text-[11px] text-muted-foreground sm:inline">
                  Enter للإرسال · Shift+Enter لسطر جديد
                </span>
                <Button
                  type="button"
                  size="icon"
                  onClick={submit}
                  disabled={!canSend}
                  aria-label="إرسال الرسالة"
                  className="size-10 shrink-0 rounded-full"
                >
                  {send.isPending ? (
                    <HugeiconsIcon
                      icon={Loading03Icon}
                      className="animate-spin"
                    />
                  ) : (
                    <HugeiconsIcon icon={SentIcon} />
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* The scroll target. `scroll-mb` matches the sticky composer's mobile
          offset, so scrolling to the end stops with the composer just above
          the bottom bar instead of on top of the newest bubble. */}
      <div
        ref={bottomRef}
        className="scroll-mb-[calc(4.625rem+env(safe-area-inset-bottom))] lg:scroll-mb-0"
      />
    </div>
  )
}
