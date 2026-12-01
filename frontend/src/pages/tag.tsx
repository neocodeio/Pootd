import { ArrowRight01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link, useParams } from 'react-router-dom'
import { PostList } from '@/components/post/post-list'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { usePageMeta } from '@/hooks/use-page-meta'
import { useBookmarkedPostIds, useFeed, useLikedPostIds } from '@/hooks/use-pootd'
import { siteUrl, tagJsonLd } from '@/lib/meta'
import { flattenPages } from '@/lib/pagination'
import { normalizeTag } from '@/lib/validation'

export function TagPage() {
  const { tag } = useParams<{ tag: string }>()
  const { user } = useAuth()
  const normalizedTag = normalizeTag(tag ?? '')
  const tagPath = `/tags/${encodeURIComponent(normalizedTag)}`

  usePageMeta({
    title: normalizedTag ? `#${normalizedTag} — بوتد` : 'وسم — بوتد',
    description: normalizedTag
      ? `منشورات المجتمع عن #${normalizedTag} على بوتد.`
      : 'وسم غير صالح على بوتد.',
    path: tagPath,
    noindex: !normalizedTag,
    jsonLd: normalizedTag ? tagJsonLd(normalizedTag, siteUrl(tagPath), siteUrl('/')) : null,
  })

  const feed = useFeed(normalizedTag || undefined, 'new')
  const posts = flattenPages(feed.data)
  const likedIds = useLikedPostIds(posts?.map((post) => post.id) ?? [])
  const bookmarkedIds = useBookmarkedPostIds(posts?.map((post) => post.id) ?? [])

  return (
    <div className="space-y-6">
      <header>
        <Link
          to="/explore"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <HugeiconsIcon icon={ArrowRight01Icon} className="size-4" />
          استكشف
        </Link>
        <h1 className="mt-3 font-heading text-2xl font-bold tracking-tight">
          <span dir="ltr">#{normalizedTag}</span>
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          أحدث المنشورات بهذا الوسم.
        </p>
      </header>

      <PostList
        posts={posts}
        isLoading={feed.isLoading}
        error={feed.error}
        likedIds={likedIds.data}
        bookmarkedIds={bookmarkedIds.data}
        onRetry={() => void feed.refetch()}
        hasMore={feed.hasNextPage}
        isLoadingMore={feed.isFetchingNextPage}
        loadError={feed.isFetchNextPageError}
        onLoadMore={() => void feed.fetchNextPage()}
        emptyTitle={`ما فيه منشورات بوسم #${normalizedTag}`}
        emptyDescription="كن أول من ينشر عن هذا الموضوع."
        emptyAction={
          <Button asChild size="sm">
            <Link to={user ? '/#compose' : '/signup'}>
              {user ? 'اكتب منشورًا' : 'أنشئ حسابًا'}
            </Link>
          </Button>
        }
      />
    </div>
  )
}
