import { useEffect, useState } from 'react'
import {
  Cancel01Icon,
  MailSend01Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { UserAvatar } from '@/components/user-avatar'
import { VerifiedBadge } from '@/components/verified-badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/use-auth'
import { useStartConversation } from '@/hooks/use-mutations'
import { useMutedIds, useSearchProfiles, useTopProfiles } from '@/hooks/use-pootd'
import { isVerified } from '@/lib/verified'

/**
 * Picks the member to open a thread with. With no term it lists the community
 * leaderboard; from two characters it searches names and usernames. Muted
 * members and the signed-in member are never offered.
 */
export function NewConversationDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const start = useStartConversation()
  const mutedIds = useMutedIds()
  const [term, setTerm] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(term), 300)
    return () => window.clearTimeout(timer)
  }, [term])

  const searching = term.trim().length >= 2
  const search = useSearchProfiles(query)
  const top = useTopProfiles(8, open && !searching)

  const muted = mutedIds.data ?? []
  const candidates = (searching ? search.data ?? [] : top.data ?? []).filter(
    (profile) => profile.id !== user?.id && !muted.includes(profile.id),
  )

  const loading = searching ? search.isLoading || term !== query : top.isLoading

  function handleOpenChange(next: boolean) {
    onOpenChange(next)
    if (!next) {
      setTerm('')
      setQuery('')
    }
  }

  function choose(profileId: string) {
    start.mutate(profileId, {
      onSuccess: (conversationId) => {
        handleOpenChange(false)
        navigate(`/messages/${conversationId}`)
      },
      onError: (error) => toast.error(error.message),
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="shrink-0 px-4 pb-3 pe-12 pt-4">
          <DialogTitle>محادثة جديدة</DialogTitle>
          <DialogDescription>
            ابحث عن عضو وابدأ محادثة خاصة.
          </DialogDescription>
        </DialogHeader>

        <div className="shrink-0 px-4 pb-3">
          <div className="relative">
            <HugeiconsIcon
              icon={Search01Icon}
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="ابحث بالاسم أو @المستخدم"
              aria-label="ابحث عن عضو"
              autoComplete="off"
              autoFocus
              className="ps-9 pe-10"
            />
            {term ? (
              <button
                type="button"
                onClick={() => setTerm('')}
                aria-label="مسح البحث"
                className="absolute end-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto border-t border-border/70">
          {!searching ? (
            <p className="px-4 pb-1 pt-3 text-[11px] font-medium text-muted-foreground">
              أبرز الأعضاء
            </p>
          ) : null}

          {loading ? (
            <div className="divide-y divide-border/70">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3 px-4 py-3">
                  <Skeleton className="size-10 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              ))}
            </div>
          ) : candidates.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              {searching
                ? 'ما لقينا أحد بهذا الاسم.'
                : 'ما فيه أعضاء متاحين الحين.'}
            </p>
          ) : (
            <div className="divide-y divide-border/70">
              {candidates.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => choose(profile.id)}
                  disabled={start.isPending}
                  className="flex w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-secondary/40 disabled:opacity-60"
                >
                  <UserAvatar profile={profile} className="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-1">
                      <span dir="auto" className="truncate text-sm font-medium">
                        {profile.display_name}
                      </span>
                      {isVerified(profile.username) ? (
                        <VerifiedBadge size="sm" username={profile.username} />
                      ) : null}
                    </span>
                    <span
                      dir="ltr"
                      className="block truncate text-end text-xs text-muted-foreground"
                    >
                      @{profile.username}
                    </span>
                  </span>
                  <HugeiconsIcon
                    icon={MailSend01Icon}
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
