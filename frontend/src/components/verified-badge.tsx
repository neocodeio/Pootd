import { CheckmarkBadge02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { isFounder } from '@/lib/verified'

/**
 * The verified seal: the icon's first path is the badge silhouette, the second
 * is the tick. The silhouette is filled with `--tag` blue and keeps its stroke
 * so the wavy points stay round; the tick is drawn again on top in
 * `--verified-check` white so it reads as a cut-out.
 *
 * The platform founder (`مؤسس بوتد`) also renders the Pootd icon as a rounded
 * tile on the **left** (end) side of the seal, at the same size, and their
 * tooltip reads «مؤسس بوتد»; every other account keeps the plain verified
 * tooltip «هالحساب موثّق». Screen readers get `حساب موثّق` / `مؤسس بوتد`.
 *
 * Sizes are explicit (`sm` = `size-3.5` in lists, `md` = `size-4` next to a
 * profile name) instead of coming from `className`, because the founder row is
 * wider than one badge and must never be squeezed to a single badge's width.
 */
const [SEAL_PATH] = CheckmarkBadge02Icon
const CHECK_PATH = CheckmarkBadge02Icon.slice(1)

const SIZE_CLASS = {
  sm: 'size-3.5',
  md: 'size-4',
} as const

function Seal({ size }: { size: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center text-tag',
        size,
      )}
    >
      <HugeiconsIcon
        icon={[SEAL_PATH]}
        aria-hidden="true"
        className="size-full"
        fill="currentColor"
        strokeWidth={1.5}
      />
      <HugeiconsIcon
        icon={CHECK_PATH}
        aria-hidden="true"
        className="absolute inset-0 size-full text-verified-check"
        strokeWidth={2.5}
      />
    </span>
  )
}

export function VerifiedBadge({
  className,
  username,
  size = 'md',
}: {
  className?: string
  username?: string
  size?: keyof typeof SIZE_CLASS
}) {
  const founder = isFounder(username)
  const badgeSize = SIZE_CLASS[size]

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {founder ? (
          // `dir="rtl"` keeps the tile on the seal's left even inside a
          // `dir="auto"` name that resolved to LTR.
          <span
            dir="rtl"
            role="img"
            aria-label="مؤسس بوتد"
            className={cn('inline-flex shrink-0 items-center gap-1', className)}
          >
            <Seal size={badgeSize} />
            <span
              aria-hidden="true"
              className={cn(
                'inline-flex shrink-0 overflow-hidden rounded-[30%] border border-border/70 bg-background',
                badgeSize,
              )}
            >
              <img
                src="/pootd_icon_black.png"
                alt=""
                className="size-full object-cover dark:invert"
                draggable={false}
              />
            </span>
          </span>
        ) : (
          <span
            role="img"
            aria-label="حساب موثّق"
            className={cn('inline-flex shrink-0', className)}
          >
            <Seal size={badgeSize} />
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={2}>
        {founder ? 'مؤسس بوتد' : 'هالحساب موثّق'}
      </TooltipContent>
    </Tooltip>
  )
}
