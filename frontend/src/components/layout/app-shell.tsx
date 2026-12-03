import { Suspense } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Brand } from '@/components/brand'
import { DiscoveryRail } from '@/components/layout/discovery-rail'
import { MessageBell } from '@/components/layout/message-bell'
import { MobileNav } from '@/components/layout/mobile-nav'
import { NotificationBell } from '@/components/layout/notification-bell'
import { Sidebar } from '@/components/layout/sidebar'
import { UserMenu } from '@/components/layout/user-menu'
import { FollowStep } from '@/components/onboarding/follow-step'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/use-auth'
import { useRealtimeSync } from '@/hooks/use-realtime'

/**
 * Pootd's shell: the navigation column on the start (right) edge, the content
 * column in the middle and the discovery rail on the end (left) edge. Below
 * `lg` the compact header and the bottom bar replace the two side columns.
 */
function MobileHeader() {
  const { user, loading } = useAuth()

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/80 bg-background/80 px-4 backdrop-blur-xl lg:hidden">
      <Brand variant="compact" />
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <MessageBell />
        <NotificationBell />
        {loading ? (
          <Skeleton className="size-9 rounded-full" />
        ) : user ? (
          <UserMenu compact />
        ) : (
          <Button asChild size="sm" variant="outline">
            <Link to="/login">دخول</Link>
          </Button>
        )}
      </div>
    </header>
  )
}

function PageFallback() {
  return (
    <div className="space-y-4 pt-4">
      <Skeleton className="h-11 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="space-y-2.5 py-4">
          <div className="flex gap-3">
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-2 h-3 w-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function AppShell() {
  useRealtimeSync()

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <MobileHeader />

      <div className="mx-auto flex w-full max-w-[1280px] justify-center gap-6 px-0 lg:px-6 xl:gap-8">
        <Sidebar />

        <main className="min-w-0 w-full max-w-[640px] flex-1 border-s border-border/70 border-e border-border/70 px-4 pb-28 pt-4 sm:px-6 sm:pt-6 lg:pb-16">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>

        <DiscoveryRail />
      </div>

      <MobileNav />
      <FollowStep />
    </div>
  )
}
