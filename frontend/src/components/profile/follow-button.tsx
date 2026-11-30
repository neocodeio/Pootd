import { UserAdd01Icon, UserCheck01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useFollowState } from '@/hooks/use-pootd'
import { useToggleFollow } from '@/hooks/use-mutations'

export function FollowButton({
  targetUserId,
  username,
  compact = false,
  onFollowed,
}: {
  targetUserId: string
  username?: string
  compact?: boolean
  onFollowed?: (following: boolean) => void
}) {
  const { user } = useAuth()
  const { data: following = false, isLoading } = useFollowState(user?.id, targetUserId)
  const { mutate: toggleFollow, isPending } = useToggleFollow()

  if (!user) return null

  const isFollowing = following
  const label = isFollowing ? 'إيقاف المتابعة' : 'متابعة'
  const accessibleLabel =
    compact && username
      ? isFollowing
        ? `إيقاف متابعة ${username}`
        : `متابعة ${username}`
      : label

  const toggle = () =>
    toggleFollow(targetUserId, {
      onSuccess: (nowFollowing) => onFollowed?.(nowFollowing),
    })

  if (compact) {
    return (
      <Button
        type="button"
        variant={isFollowing ? 'outline' : 'default'}
        size="icon-sm"
        disabled={isPending || isLoading}
        onClick={toggle}
        aria-label={accessibleLabel}
        title={accessibleLabel}
      >
        <HugeiconsIcon icon={isFollowing ? UserCheck01Icon : UserAdd01Icon} />
      </Button>
    )
  }

  return (
    <Button
      type="button"
      variant={isFollowing ? 'outline' : 'default'}
      size="sm"
      disabled={isPending || isLoading}
      onClick={toggle}
    >
      {isFollowing ? (
        <HugeiconsIcon icon={UserCheck01Icon} />
      ) : (
        <HugeiconsIcon icon={UserAdd01Icon} />
      )}
      {label}
    </Button>
  )
}
