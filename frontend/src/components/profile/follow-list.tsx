import { Loading03Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { UserAvatar } from '@/components/user-avatar'
import { VerifiedBadge } from '@/components/verified-badge'
import { useFollows } from '@/hooks/use-pootd'
import { flattenPages } from '@/lib/pagination'
import { isVerified } from '@/lib/verified'

export function FollowList({
  open,
  onOpenChange,
  userId,
  kind,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string | undefined
  kind: 'followers' | 'following'
}) {
  // Fetching is deferred until the dialog opens, so a profile view never
  // downloads the social graph just to show its counters.
  const {
    data,
    isLoading,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useFollows(userId, kind, open)
  const users = flattenPages(data) ?? []
  const isFollowers = kind === 'followers'
  const title = isFollowers ? 'المتابعون' : 'يتابع'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[70vh] overflow-y-auto rounded-2xl sm:max-w-md"
      >
        <DialogTitle className="font-heading text-lg">{title}</DialogTitle>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3 px-2 py-2">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <p className="text-sm text-muted-foreground">تعذّر تحميل القائمة.</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => void refetch()}
            >
              حاول مرة ثانية
            </Button>
          </div>
        ) : users.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {isFollowers ? 'لا يتبع أحد بعد.' : 'لا يتبع أحدًا بعد.'}
          </p>
        ) : (
          <div className="space-y-1">
            {users.map((profile) => (
              <Link
                key={profile.id}
                to={`/u/${profile.username}`}
                onClick={() => onOpenChange(false)}
                className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-secondary/60"
              >
                <UserAvatar
                  profile={profile}
                  name={profile.display_name}
                  className="size-9 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="flex min-w-0 items-center gap-1 text-sm font-semibold">
                    <span className="truncate">{profile.display_name}</span>
                    {isVerified(profile.username) ? (
                      <VerifiedBadge size="sm" username={profile.username} />
                    ) : null}
                  </p>
                  <p dir="ltr" className="truncate text-xs text-muted-foreground">
                    @{profile.username}
                  </p>
                </div>
              </Link>
            ))}

            {hasNextPage ? (
              <div className="flex justify-center pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="rounded-full px-4 text-xs text-muted-foreground hover:text-foreground"
                >
                  {isFetchingNextPage ? (
                    <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
                  ) : null}
                  عرض المزيد
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
