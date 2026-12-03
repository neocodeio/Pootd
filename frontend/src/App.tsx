import { lazy, Suspense, useEffect } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from '@/hooks/use-auth'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { usePageMeta } from '@/hooks/use-page-meta'
import { useTheme } from '@/hooks/use-theme'
import { AppShell } from '@/components/layout/app-shell'
import { RequireAuth } from '@/components/require-auth'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { isSupabaseConfigured } from '@/lib/supabase'
import { SetupPage } from '@/pages/setup'
import * as Sentry from '@sentry/react'

Sentry.init({
  dsn: 'https://399d770b98e2a0224ba704c628b5e713@o4512457881288704.ingest.us.sentry.io/4512457892364288',
})

const FeedPage = lazy(() =>
  import('@/pages/feed').then((module) => ({ default: module.FeedPage })),
)
const ExplorePage = lazy(() =>
  import('@/pages/explore').then((module) => ({ default: module.ExplorePage })),
)
const TagPage = lazy(() =>
  import('@/pages/tag').then((module) => ({ default: module.TagPage })),
)
const PostPage = lazy(() =>
  import('@/pages/post').then((module) => ({ default: module.PostPage })),
)
const ProfilePage = lazy(() =>
  import('@/pages/profile').then((module) => ({ default: module.ProfilePage })),
)
const SettingsPage = lazy(() =>
  import('@/pages/settings').then((module) => ({ default: module.SettingsPage })),
)
const LoginPage = lazy(() =>
  import('@/pages/login').then((module) => ({ default: module.LoginPage })),
)
const SignupPage = lazy(() =>
  import('@/pages/signup').then((module) => ({ default: module.SignupPage })),
)
const VerifyPage = lazy(() =>
  import('@/pages/verify').then((module) => ({ default: module.VerifyPage })),
)
const NotificationsPage = lazy(() =>
  import('@/pages/notifications').then((module) => ({
    default: module.NotificationsPage,
  })),
)
const ActivityPage = lazy(() =>
  import('@/pages/activity').then((module) => ({
    default: module.ActivityPage,
  })),
)
const MessagesPage = lazy(() =>
  import('@/pages/messages').then((module) => ({
    default: module.MessagesPage,
  })),
)
const ConversationPage = lazy(() =>
  import('@/pages/conversation').then((module) => ({
    default: module.ConversationPage,
  })),
)
const ResetPage = lazy(() =>
  import('@/pages/reset').then((module) => ({ default: module.ResetPage })),
)
const ResetPasswordPage = lazy(() =>
  import('@/pages/reset-password').then((module) => ({
    default: module.ResetPasswordPage,
  })),
)
const NotFoundPage = lazy(() =>
  import('@/pages/not-found').then((module) => ({ default: module.NotFoundPage })),
)

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) return
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return null
}

/** The old /search page now lives on Explore; keep its links working. */
function SearchRedirect() {
  const { search } = useLocation()
  return <Navigate to={{ pathname: '/explore', search }} replace />
}

/**
 * Keeps a route out of search results and gives it its own title. Public pages
 * set their metadata themselves, because theirs depends on loaded data.
 */
function PrivatePage({ title, children }: { title: string; children: ReactNode }) {
  const { pathname } = useLocation()
  usePageMeta({ title, path: pathname, noindex: true })
  return <>{children}</>
}

function FullPageFallback() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="size-2 animate-pulse rounded-full bg-foreground" />
        جارٍ التحميل…
      </div>
    </div>
  )
}

export default function App() {
  const { resolvedTheme } = useTheme()

  if (!isSupabaseConfigured) {
    return (
      <BrowserRouter>
        <SetupPage />
        <Toaster theme={resolvedTheme} position="bottom-center" />
      </BrowserRouter>
    )
  }

  return (
    <BrowserRouter>
      <TooltipProvider delayDuration={200}>
        <AuthProvider>
          <ScrollToTop />
          <Suspense fallback={<FullPageFallback />}>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<FeedPage />} />
                <Route path="explore" element={<ExplorePage />} />
                <Route path="search" element={<SearchRedirect />} />
                <Route
                  path="notifications"
                  element={
                    <RequireAuth>
                      <PrivatePage title="الإشعارات — بوتد">
                        <NotificationsPage />
                      </PrivatePage>
                    </RequireAuth>
                  }
                />
                <Route
                  path="activity"
                  element={
                    <RequireAuth>
                      <PrivatePage title="لوحة النشاط — بوتد">
                        <ActivityPage />
                      </PrivatePage>
                    </RequireAuth>
                  }
                />
                <Route
                  path="messages"
                  element={
                    <RequireAuth>
                      <PrivatePage title="الرسائل — بوتد">
                        <MessagesPage />
                      </PrivatePage>
                    </RequireAuth>
                  }
                />
                <Route
                  path="messages/:id"
                  element={
                    <RequireAuth>
                      <PrivatePage title="محادثة — بوتد">
                        <ConversationPage />
                      </PrivatePage>
                    </RequireAuth>
                  }
                />
                <Route path="tags/:tag" element={<TagPage />} />
                <Route path="p/:id" element={<PostPage />} />
                <Route path="u/:username" element={<ProfilePage />} />
                <Route
                  path="settings"
                  element={
                    <RequireAuth>
                      <PrivatePage title="الإعدادات — بوتد">
                        <SettingsPage />
                      </PrivatePage>
                    </RequireAuth>
                  }
                />
                <Route
                  path="*"
                  element={
                    <PrivatePage title="الصفحة غير موجودة — بوتد">
                      <NotFoundPage />
                    </PrivatePage>
                  }
                />
              </Route>
              <Route
                path="/login"
                element={
                  <PrivatePage title="تسجيل الدخول — بوتد">
                    <LoginPage />
                  </PrivatePage>
                }
              />
              <Route
                path="/signup"
                element={
                  <PrivatePage title="إنشاء حساب — بوتد">
                    <SignupPage />
                  </PrivatePage>
                }
              />
              <Route
                path="/verify"
                element={
                  <PrivatePage title="تأكيد البريد — بوتد">
                    <VerifyPage />
                  </PrivatePage>
                }
              />
              <Route
                path="/reset"
                element={
                  <PrivatePage title="استعادة كلمة المرور — بوتد">
                    <ResetPage />
                  </PrivatePage>
                }
              />
              <Route
                path="/reset/password"
                element={
                  <PrivatePage title="كلمة مرور جديدة — بوتد">
                    <ResetPasswordPage />
                  </PrivatePage>
                }
              />
            </Routes>
          </Suspense>
          <Toaster theme={resolvedTheme} position="bottom-center" />
        </AuthProvider>
      </TooltipProvider>
      <Analytics />
      <SpeedInsights />
    </BrowserRouter>
  )
}
