import type { ReactNode } from 'react'
import {
  ChartAnalysisIcon,
  DiscoverCircleIcon,
  Home03Icon,
  Mail01Icon,
  Notification01Icon,
  PencilEdit02Icon,
  Settings01Icon,
  UserIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link, NavLink } from 'react-router-dom'
import { Brand } from '@/components/brand'
import { ThemeToggle } from '@/components/theme-toggle'
import { UserMenu } from '@/components/layout/user-menu'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useUnreadNotificationCount } from '@/hooks/use-pootd'
import { cn } from '@/lib/utils'

const currentYear = new Date().getFullYear()

function itemClass(isActive: boolean): string {
  return cn(
    'flex h-11 items-center gap-3 rounded-full px-4 text-sm font-medium transition-colors',
    isActive
      ? 'bg-secondary text-foreground'
      : 'text-muted-foreground hover:bg-secondary/40 hover:text-foreground',
  )
}

function SidebarLink({
  to,
  icon,
  children,
  end = false,
  trailing,
}: {
  to: string
  icon: ReactNode
  children: ReactNode
  end?: boolean
  trailing?: ReactNode
}) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => itemClass(isActive)}>
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {trailing ? <span className="shrink-0">{trailing}</span> : null}
    </NavLink>
  )
}

/**
 * A destination that does not exist yet: the row keeps the nav geometry but is
 * not a link and is not focusable, and a «قريبًا» pill marks it as upcoming.
 */
function SidebarComingSoon({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div
      aria-disabled="true"
      className="flex h-11 cursor-default items-center gap-3 rounded-full px-4 text-sm font-medium text-muted-foreground"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-[11px] font-medium leading-4 text-muted-foreground">
        قريبًا
      </span>
    </div>
  )
}

function SidebarNotifications() {
  const unread = useUnreadNotificationCount()
  const count = unread.data ?? 0

  return (
    <SidebarLink
      to="/notifications"
      icon={<HugeiconsIcon icon={Notification01Icon} className="size-5" />}
      trailing={
        count > 0 ? (
          <span className="flex min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 text-[10px] font-semibold leading-5 text-background tabular-nums">
            {count > 9 ? '9+' : count}
          </span>
        ) : undefined
      }
    >
      الإشعارات
    </SidebarLink>
  )
}

/**
 * Desktop navigation column. Pootd keeps its own three destinations plus the
 * member's activity dashboard; the column also carries the create action, the
 * theme switch and the account menu, so the top header has no desktop duty.
 */
export function Sidebar() {
  const { user, profile } = useAuth()

  return (
    <aside className="sticky top-0 hidden h-svh w-[232px] shrink-0 flex-col overflow-y-auto py-6 lg:flex">
      <Brand className="ps-2" />

      <nav aria-label="التنقل الرئيسي" className="mt-7 flex flex-col gap-1">
        <SidebarLink to="/" end icon={<HugeiconsIcon icon={Home03Icon} className="size-5" />}>
          الرئيسية
        </SidebarLink>
        <SidebarLink
          to="/explore"
          icon={<HugeiconsIcon icon={DiscoverCircleIcon} className="size-5" />}
        >
          استكشف
        </SidebarLink>
        {user ? (
          <SidebarLink
            to="/activity"
            icon={<HugeiconsIcon icon={ChartAnalysisIcon} className="size-5" />}
          >
            نشاطي
          </SidebarLink>
        ) : null}
        {user && profile ? (
          <SidebarLink
            to={`/u/${profile.username}`}
            icon={<HugeiconsIcon icon={UserIcon} className="size-5" />}
          >
            ملفي
          </SidebarLink>
        ) : null}
        {user ? <SidebarNotifications /> : null}
        {user ? (
          <SidebarComingSoon
            icon={<HugeiconsIcon icon={Mail01Icon} className="size-5" />}
            label="الرسائل"
          />
        ) : null}
        {user ? (
          <SidebarLink
            to="/settings"
            icon={<HugeiconsIcon icon={Settings01Icon} className="size-5" />}
          >
            الإعدادات
          </SidebarLink>
        ) : null}
      </nav>

      <div className="mt-auto space-y-3 pt-6">
        <Button asChild className="h-11 w-full rounded-full px-4">
          <Link to={user ? '/#compose' : '/signup'}>
            <HugeiconsIcon icon={PencilEdit02Icon} />
            {user ? 'أنشئ منشور' : 'إنشاء حساب'}
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="min-w-0 flex-1">
              <UserMenu />
            </div>
          ) : (
            <Button asChild variant="ghost" size="sm" className="me-auto rounded-full px-3 text-muted-foreground hover:text-foreground">
              <Link to="/login">تسجيل الدخول</Link>
            </Button>
          )}
          <ThemeToggle className="shrink-0" />
        </div>

        <p className="px-2 text-[11px] leading-5 text-muted-foreground/70">
          © {currentYear} بوتد
          <br />
          مساحة عربية للأمن السيبراني
        </p>
      </div>
    </aside>
  )
}
