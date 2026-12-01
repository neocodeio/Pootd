import { Search01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from 'react-router-dom'
import { JoinCard } from '@/components/join-card'
import { TopUsers } from '@/components/profile/top-users'
import { TrendingTags } from '@/components/trending-tags'
import { useAuth } from '@/hooks/use-auth'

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
