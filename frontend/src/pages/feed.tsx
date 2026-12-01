import { useState } from 'react'
import { Search01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link, useLocation } from 'react-router-dom'
import { Composer } from '@/components/post/composer'
import { PostList } from '@/components/post/post-list'
import { Button } from '@/components/ui/button'
import { Tab, TabBar } from '@/components/ui/tab-bar'
import { Tabs } from '@/components/ui/tabs'
import { useAuth } from '@/hooks/use-auth'
import { usePageMeta } from '@/hooks/use-page-meta'
import {
  useBookmarkedPostIds,
  useFeed,
  useFollowingFeed,
  useLikedPostIds,
} from '@/hooks/use-pootd'
import { SITE_TITLE } from '@/lib/meta'
import { flattenPages } from '@/lib/pagination'

type FeedScope = 'all' | 'following' | 'top'

export function FeedPage() {
  const { user } = useAuth()
  const location = useLocation()
  const [scope, setScope] = useState<FeedScope>('all')

  usePageMeta({ title: SITE_TITLE, path: '/' })
  // «أتابعهم» only exists for signed-in members; signing out falls back to «الأحدث».
  const active: FeedScope = scope === 'following' && !user ? 'all' : scope

  const allFeed = useFeed(undefined, 'new', active === 'all')
  const topFeed = useFeed(undefined, 'top', active === 'top')
  const followingFeed = useFollowingFeed(active === 'following')
  const feed = active === 'following' ? followingFeed : active === 'top' ? topFeed : allFeed

  const posts = flattenPages(feed.data)
  const likedIds = useLikedPostIds(posts?.map((post) => post.id) ?? [])
  const bookmarkedIds = useBookmarkedPostIds(posts?.map((post) => post.id) ?? [])

  const noFollows = active === 'following' && followingFeed.followingCount === 0
  const emptyTitle = noFollows
    ? 'لم تتابع أحدًا بعد'
    : active === 'following'
      ? 'ما فيه منشورات من متابعاتك بعد'
      : active === 'top'
        ? 'ما فيه منشورات أعلى بعد'
        : 'ما فيه منشورات بعد'
  const emptyDescription = noFollows
    ? 'تابع أعضاء من صفحة الاستكشاف، وتظهر منشوراتهم هنا أول بأول.'
    : active === 'following'
      ? 'منشورات من تتابعهم تظهر هنا أول بأول.'
      : user
        ? 'كن أول من يبدأ النقاش.'
        : 'انضم للمجتمع وابدأ أول نقاش.'

  return (
    <div>
      <header className="bleed-x gutter-x z-20 flex h-12 items-stretch gap-2 border-b border-border/70 lg:sticky lg:top-0 lg:bg-background/85 lg:backdrop-blur-xl">
        <h1 className="sr-only">الرئيسية</h1>

        <Tabs
          value={active}
          onValueChange={(value) => setScope(value as FeedScope)}
          className="min-w-0 flex-1"
        >
          <TabBar>
            <Tab value="all">الأحدث</Tab>
            {user ? <Tab value="following">أتابعهم</Tab> : null}
            <Tab value="top">الأعلى</Tab>
          </TabBar>
        </Tabs>

        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          className="my-auto rounded-full text-muted-foreground hover:text-foreground"
        >
          <Link to="/explore" aria-label="ابحث في المجتمع" title="ابحث في المجتمع">
            <HugeiconsIcon icon={Search01Icon} className="size-4" />
          </Link>
        </Button>
      </header>

      <Composer autoFocus={location.hash === '#compose'} />

      <PostList
        posts={posts}
        isLoading={
          feed.isLoading || (active === 'following' && followingFeed.isPreparing)
        }
        error={
          feed.error ??
          (active === 'following' ? followingFeed.followingError : null)
        }
        likedIds={likedIds.data}
        bookmarkedIds={bookmarkedIds.data}
        onRetry={() => void feed.refetch()}
        hasMore={feed.hasNextPage}
        isLoadingMore={feed.isFetchingNextPage}
        loadError={feed.isFetchNextPageError}
        onLoadMore={() => void feed.fetchNextPage()}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        emptyAction={
          noFollows ? (
            <Button asChild size="sm">
              <Link to="/explore">استكشف الأعضاء</Link>
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link to={user ? '/#compose' : '/signup'}>
                {user ? 'اكتب منشورًا' : 'أنشئ حسابًا'}
              </Link>
            </Button>
          )
        }
      />
    </div>
  )
}
