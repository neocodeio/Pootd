import { useState } from 'react'
import {
  ChevronLeftIcon,
  MailAdd01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/empty-state'
import { NewConversationDialog } from '@/components/messages/new-conversation-dialog'
import { UserAvatar } from '@/components/user-avatar'
import { VerifiedBadge } from '@/components/verified-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/use-auth'
import { useConversations } from '@/hooks/use-pootd'
import { timeAgo } from '@/lib/format'
import { messagePreview } from '@/lib/messages'
import { cn } from '@/lib/utils'
import { isVerified } from '@/lib/verified'

export function MessagesPage() {
  const { user } = useAuth()
  const conversations = useConversations()
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">
            الرسائل
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            محادثاتك الخاصة مع أعضاء المجتمع.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          className="rounded-full"
          onClick={() => setDialogOpen(true)}
        >
          <HugeiconsIcon icon={MailAdd01Icon} />
          محادثة جديدة
        </Button>
      </header>

      {conversations.isLoading ? (
        <Card className="divide-y divide-border/70">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 p-4 sm:px-5">
              <Skeleton className="size-11 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-3 w-56" />
              </div>
            </div>
          ))}
        </Card>
      ) : conversations.error ? (
        <EmptyState
          title="تعذّر تحميل الرسائل"
          description={conversations.error.message}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void conversations.refetch()}
            >
              حاول مرة ثانية
            </Button>
          }
        />
      ) : (conversations.data ?? []).length === 0 ? (
        <EmptyState
          title="ما فيه محادثات بعد"
          description="ابدأ محادثة خاصة مع عضو من المجتمع."
          action={
            <Button
              type="button"
              size="sm"
              className="rounded-full"
              onClick={() => setDialogOpen(true)}
            >
              <HugeiconsIcon icon={MailAdd01Icon} />
              ابدأ محادثة
            </Button>
          }
        />
      ) : (
        <Card className="divide-y divide-border/70 overflow-hidden">
          {(conversations.data ?? []).map((conversation) => {
            const peer = {
              display_name: conversation.peer_display_name,
              username: conversation.peer_username,
              avatar_url: conversation.peer_avatar_url,
            }
            const mine = conversation.last_sender_id === user?.id
            const unread = conversation.unread_count

            return (
              <Link
                key={conversation.conversation_id}
                to={`/messages/${conversation.conversation_id}`}
                className="flex items-center gap-3 p-4 transition-colors hover:bg-secondary/40 sm:px-5"
              >
                <UserAvatar profile={peer} className="size-11" />

                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1">
                    <span
                      dir="auto"
                      className="truncate text-sm font-semibold"
                    >
                      {peer.display_name}
                    </span>
                    {isVerified(peer.username) ? (
                      <VerifiedBadge size="sm" username={peer.username} />
                    ) : null}
                    <span className="ms-auto shrink-0 ps-2 text-[11px] text-muted-foreground">
                      {timeAgo(conversation.last_message_at)}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center gap-2">
                    <p
                      className={cn(
                        'min-w-0 flex-1 truncate text-xs',
                        unread > 0 ? 'text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {conversation.last_message
                        ? `${mine ? 'أنت: ' : ''}${messagePreview(
                            conversation.last_message,
                          )}`
                        : 'ابدأ المحادثة'}
                    </p>
                    {unread > 0 ? (
                      <span className="flex min-w-5 shrink-0 items-center justify-center rounded-full bg-foreground px-1.5 text-[10px] font-semibold leading-5 text-background tabular-nums">
                        {unread > 9 ? '9+' : unread}
                      </span>
                    ) : null}
                  </div>
                </div>

                <HugeiconsIcon
                  icon={ChevronLeftIcon}
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </Link>
            )
          })}
        </Card>
      )}

      <NewConversationDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  )
}
