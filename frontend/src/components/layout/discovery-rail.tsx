import { Search01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from 'react-router-dom'
import { TopUsers } from '@/components/profile/top-users'
import { TrendingTags } from '@/components/trending-tags'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/hooks/use-auth'

function JoinCard() {
  return (
    <Card className="p-4">
      <p className="text-sm font-semibold">انضم إلى النقاش</p>
      <p className="mt-1 text-xs leading-6 text-muted-foreground">
        أنشئ حسابك عشان تنشر، تعلّق، وتتابع أعضاء المجتمع.
      </p>
      <div className="mt-4 flex flex-col gap-2">
        <Button asChild size="sm" className="rounded-full">
          <Link to="/signup">إنشاء حساب</Link>
        </Button>
        <Button asChild variant="outline" size="sm" className="rounded-full">
          <Link to="/login">تسجيل الدخول</Link>
        </Button>
      </div>
    </Card>
  )
}

/**
 * Desktop discovery column (wide screens only): the search entry point, what
 * the community is talking about, and the members worth following.
 */
export function DiscoveryRail() {
  const { user } = useAuth()

  return (
    <aside className="sticky top-0 hidden h-svh w-[280px] shrink-0 flex-col gap-5 overflow-y-auto py-6 xl:flex">
      <Link
        to="/explore"
        className="flex h-10 shrink-0 items-center gap-2.5 rounded-full bg-secondary/40 px-4 text-sm text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
      >
        <HugeiconsIcon icon={Search01Icon} className="size-4 shrink-0" />
        ابحث عن أعضاء أو وسوم
      </Link>

      <TrendingTags limit={5} />
      <TopUsers limit={3} compact />
      {user ? null : <JoinCard />}
    </aside>
  )
}
