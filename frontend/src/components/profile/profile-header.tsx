import { useState } from 'react'
import {
  BriefcaseBusinessIcon,
  Calendar01Icon,
  Link04Icon,
  Location01Icon,
  MailSend01Icon,
  MoreHorizontalIcon,
  Settings01Icon,
  Share08Icon,
  UserAccountIcon,
  ZoomInIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ImagePreview } from '@/components/image-preview'
import { ExpertiseDialog } from '@/components/profile/expertise-dialog'
import { FollowButton } from '@/components/profile/follow-button'
import { FollowList } from '@/components/profile/follow-list'
import { UserAvatar } from '@/components/user-avatar'
import { VerifiedBadge } from '@/components/verified-badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuth } from '@/hooks/use-auth'
import { useStartConversation } from '@/hooks/use-mutations'
import { hasExpertise } from '@/lib/expertise'
import { formatCount, formatJoined, safeHostname } from '@/lib/format'
import { parseSocialLinks, SOCIAL_PLATFORMS } from '@/lib/social'
import { isVerified } from '@/lib/verified'
import type { Profile } from '@/lib/types'

function StatButton({
  label,
  value,
  ariaLabel,
  onClick,
}: {
  label: string
  value: string
  ariaLabel: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={ariaLabel}
      className="-my-1 inline-flex items-center gap-1 rounded-full py-1 outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="font-semibold tabular-nums text-foreground">{value}</span>
      <span>{label}</span>
    </button>
  )
}

function StatText({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="font-semibold tabular-nums text-foreground">{value}</span>
      <span>{label}</span>
    </span>
  )
}

export function ProfileHeader({
  profile,
  isOwn,
}: {
  profile: Profile
  isOwn: boolean
}) {
  const [preview, setPreview] = useState<{ src: string; alt: string } | null>(null)
  const { user } = useAuth()
  const navigate = useNavigate()
  const startConversation = useStartConversation()
  const [list, setList] = useState<{ kind: 'followers' | 'following'; open: boolean } | null>(null)
  const [expertiseOpen, setExpertiseOpen] = useState(false)
  // Counters come from the profile row (maintained by database triggers), so
  // they are correct for signed-out visitors and never require loading the
  // whole graph.
  const followersCount = profile.followers_count ?? 0
  const followingCount = profile.following_count ?? 0
  const socialLinks = parseSocialLinks(profile.social_links)
  const expertiseAvailable = hasExpertise(profile)
  const city = (profile.city ?? '').trim()

  function profileUrl() {
    return `${window.location.origin}/u/${profile.username}`
  }

  function messageProfile() {
    startConversation.mutate(profile.id, {
      onSuccess: (conversationId) => navigate(`/messages/${conversationId}`),
      onError: (error) => toast.error(error.message),
    })
  }

  async function copyProfileLink() {
    try {
      await navigator.clipboard.writeText(profileUrl())
      toast.success('تم نسخ رابط الملف')
    } catch {
      toast.error('تعذّر نسخ الرابط.')
    }
  }

  async function shareProfile() {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${profile.display_name} على Pootd`,
          text: profile.bio || `ملف ${profile.display_name} على Pootd`,
          url: profileUrl(),
        })
        return
      } catch (error) {
        // Dismissing the native sheet is not a failure — stay quiet.
        if ((error as DOMException | undefined)?.name === 'AbortError') return
      }
    }

    await copyProfileLink()
  }

  return (
    <div>
      {profile.cover_image_url ? (
        <button
          type="button"
          onClick={() =>
            setPreview({
              src: profile.cover_image_url,
              alt: `صورة غلاف ${profile.display_name}`,
            })
          }
          className="group relative mb-4 block h-28 w-full cursor-zoom-in overflow-hidden rounded-2xl border border-border sm:h-36"
          aria-label="تكبير صورة الغلاف"
        >
          <img
            src={profile.cover_image_url}
            alt={`صورة غلاف ${profile.display_name}`}
            className="size-full object-cover"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
            <span className="rounded-full bg-black/50 p-2 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <HugeiconsIcon icon={ZoomInIcon} className="size-4" />
            </span>
          </span>
        </button>
      ) : null}

      <div className="flex flex-wrap items-start gap-x-3 gap-y-3 sm:gap-x-4">
        {profile.avatar_url ? (
          <button
            type="button"
            onClick={() =>
              setPreview({
                src: profile.avatar_url,
                alt: `صورة ${profile.display_name}`,
              })
            }
            className="group relative shrink-0 cursor-zoom-in rounded-full"
            aria-label="تكبير الصورة الشخصية"
          >
            <UserAvatar profile={profile} className="size-16 sm:size-20" />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/0 text-white opacity-0 transition-opacity group-hover:bg-black/25 group-hover:opacity-100">
              <HugeiconsIcon icon={ZoomInIcon} className="size-5" />
            </span>
          </button>
        ) : (
          <UserAvatar profile={profile} className="size-16 sm:size-20" />
        )}

        <div className="min-w-0 flex-1 pt-0.5">
          <h1
            dir="auto"
            className="flex flex-wrap items-center gap-1.5 text-lg font-semibold tracking-tight sm:text-xl"
          >
            {profile.display_name}
            {isVerified(profile.username) ? (
              <VerifiedBadge username={profile.username} />
            ) : null}
          </h1>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            <span dir="ltr">@{profile.username}</span>
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          {expertiseAvailable ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-haspopup="dialog"
              aria-expanded={expertiseOpen}
              onClick={() => setExpertiseOpen(true)}
            >
              <HugeiconsIcon icon={UserAccountIcon} />
              {isOwn ? (
                'المزيد عني'
              ) : (
                <>
                  <span className="sm:hidden">المزيد</span>
                  <span className="hidden sm:inline">المزيد عن العضو</span>
                </>
              )}
            </Button>
          ) : null}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="rounded-full text-muted-foreground"
                aria-label="خيارات الملف"
              >
                <HugeiconsIcon icon={MoreHorizontalIcon} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {user && !isOwn ? (
                <DropdownMenuItem
                  disabled={startConversation.isPending}
                  onSelect={messageProfile}
                >
                  <HugeiconsIcon icon={MailSend01Icon} />
                  إرسال رسالة
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onSelect={() => void shareProfile()}>
                <HugeiconsIcon icon={Share08Icon} />
                مشاركة الملف
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void copyProfileLink()}>
                <HugeiconsIcon icon={Link04Icon} />
                نسخ الرابط
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {isOwn ? (
            <Button asChild size="sm">
              <Link to="/settings">
                <HugeiconsIcon icon={Settings01Icon} />
                تعديل
              </Link>
            </Button>
          ) : user ? (
            <FollowButton targetUserId={profile.id} />
          ) : null}
        </div>
      </div>

      {profile.bio ? (
        <p
          dir="auto"
          className="mt-3 max-w-prose whitespace-pre-wrap break-words text-sm leading-7 text-foreground/85"
        >
          {profile.bio}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
        {user ? (
          <>
            <StatButton
              label="متابع"
              value={formatCount(followersCount)}
              ariaLabel="عرض المتابعين"
              onClick={() => setList({ kind: 'followers', open: true })}
            />
            <StatButton
              label="يتابع"
              value={formatCount(followingCount)}
              ariaLabel="عرض الحسابات التي يتابعها"
              onClick={() => setList({ kind: 'following', open: true })}
            />
          </>
        ) : (
          <>
            <StatText label="متابع" value={formatCount(followersCount)} />
            <StatText label="يتابع" value={formatCount(followingCount)} />
          </>
        )}

        {city ? (
          <span dir="auto" className="inline-flex items-center gap-1.5">
            <HugeiconsIcon icon={Location01Icon} className="size-3.5" />
            {city}
          </span>
        ) : null}

        <span className="inline-flex items-center gap-1.5">
          <HugeiconsIcon icon={Calendar01Icon} className="size-3.5" />
          انضم في {formatJoined(profile.created_at)}
        </span>

        {profile.website ? (
          <a
            href={profile.website}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <HugeiconsIcon icon={BriefcaseBusinessIcon} className="size-3.5" />
            {safeHostname(profile.website)}
          </a>
        ) : null}
      </div>

      {/* Social accounts keep the end edge, but on their own line under the meta
          row instead of sharing it. */}
      {socialLinks.length > 0 ? (
        <div className="mt-1.5 flex items-center justify-end gap-0.5">
          {socialLinks.map((link) => {
            const config = SOCIAL_PLATFORMS[link.platform]

            return (
              <Tooltip key={link.platform}>
                <TooltipTrigger asChild>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={config.label}
                    className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <HugeiconsIcon icon={config.icon} className="size-4" aria-hidden="true" />
                  </a>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={4}>
                  {config.label}
                </TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      ) : null}

      <FollowList
        open={list?.open ?? false}
        onOpenChange={(open) => {
          if (!open) setList(null)
        }}
        userId={user ? profile.id : undefined}
        kind={list?.kind ?? 'followers'}
      />
      <ExpertiseDialog
        open={expertiseOpen}
        onOpenChange={setExpertiseOpen}
        profile={profile}
        isOwn={isOwn}
      />
      {preview ? (
        <ImagePreview
          open
          onOpenChange={(open) => {
            if (!open) setPreview(null)
          }}
          src={preview.src}
          alt={preview.alt}
        />
      ) : null}
    </div>
  )
}
