import { Settings01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from 'react-router-dom'
import { ExpertiseDetails } from '@/components/profile/profile-expertise'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Profile } from '@/lib/types'

/**
 * «المزيد عني» sheet: the profile's expertise lives here instead of a permanent
 * card between the header and the tabs, so the profile stays quiet and flat.
 *
 * Same fixed header + scrollable body + fixed footer column as the share
 * dialog, so it always fits the viewport and only the middle scrolls.
 */
export function ExpertiseDialog({
  open,
  onOpenChange,
  profile,
  isOwn,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  profile: Profile
  isOwn: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-full flex-col gap-0 overflow-hidden border border-border p-0 sm:max-w-md">
        <DialogHeader className="shrink-0 gap-1 px-4 pb-3 pe-12 pt-4">
          <DialogTitle className="text-[15px]">
            {isOwn ? 'المزيد عني' : 'المزيد عن العضو'}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            الخبرة والمهارات والأدوات والشهادات المسجّلة في الملف.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
          <ExpertiseDetails profile={profile} />
        </div>

        <DialogFooter className="mx-0 my-0 shrink-0 flex-row justify-end gap-2 rounded-b-xl border-t border-border bg-muted/50 px-4 py-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            إغلاق
          </Button>
          {isOwn ? (
            <Button asChild size="sm" className="gap-1.5">
              <Link to="/settings" onClick={() => onOpenChange(false)}>
                <HugeiconsIcon icon={Settings01Icon} />
                تعديل
              </Link>
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
