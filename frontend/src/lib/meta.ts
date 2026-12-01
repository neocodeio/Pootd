/**
 * Per-route document metadata.
 *
 * The app is a client-rendered SPA, so `index.html` can only carry the site
 * defaults; every page overwrites the title, the description, the canonical
 * URL, the Open Graph/Twitter card and the JSON-LD block through
 * `applyPageMeta`. `api/og.js` renders the same values server-side for link
 * previews and crawlers, so the two must stay in sync (title and description
 * shapes match).
 */

export const SITE_NAME = 'بوتد'
export const SITE_TITLE = 'بوتد — مجتمع الأمن السيبراني العربي'
export const SITE_DESCRIPTION =
  'بوتد مجتمع عربي للأمن السيبراني. شارك اكتشافاتك، اسأل، وتواصل مع ناس تشبهك.'
export const DEFAULT_OG_IMAGE = '/og-default.png'
export const DEFAULT_OG_IMAGE_WIDTH = 1200
export const DEFAULT_OG_IMAGE_HEIGHT = 630
export const SITE_IMAGE_ALT = 'بوتد — مجتمع الأمن السيبراني العربي'

/** Longest description we hand to search engines and link previews. */
export const META_DESCRIPTION_LIMIT = 160

export type PageMeta = {
  /** Ready-to-render title, already carrying the «— بوتد» suffix. */
  title: string
  description?: string
  /** Router path starting with `/`; becomes the canonical URL. */
  path: string
  /** Absolute URL, or a site-relative path such as `/pwa-512.png`. */
  image?: string | null
  /** Alt text for the preview image; falls back to the title. */
  imageAlt?: string | null
  type?: 'website' | 'article' | 'profile'
  publishedTime?: string | null
  /** Keep private screens (dashboard, settings, auth) out of search results. */
  noindex?: boolean
  jsonLd?: Record<string, unknown> | null
}

export function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

/**
 * Collapses whitespace and cuts at a word boundary, appending `…` only when
 * something was actually dropped.
 */
export function excerpt(value: string, limit = META_DESCRIPTION_LIMIT): string {
  const text = collapseWhitespace(value)
  if (text.length <= limit) return text

  const cut = text.slice(0, limit - 1)
  const boundary = cut.lastIndexOf(' ')
  const trimmed = boundary > limit * 0.6 ? cut.slice(0, boundary) : cut
  return `${trimmed.replace(/[\s،.,؛:!?-]+$/u, '')}…`
}

/** Site-relative paths become absolute against the current origin. */
export function absoluteUrl(value: string | null | undefined, origin: string): string | null {
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  return `${origin.replace(/\/+$/, '')}${value.startsWith('/') ? '' : '/'}${value}`
}

/** Absolute origin of the running app, used to build JSON-LD URLs. */
export function siteOrigin(): string {
  return typeof window === 'undefined' ? '' : window.location.origin
}

/** Absolute URL for a router path (`siteUrl('/u/amin')`). */
export function siteUrl(path: string): string {
  return `${siteOrigin()}${path.startsWith('/') ? '' : '/'}${path}`
}

function upsertMeta(
  doc: Document,
  attribute: 'name' | 'property',
  key: string,
  content: string | null,
): void {
  const selector = `meta[${attribute}="${key}"]`
  const existing = doc.head.querySelector<HTMLMetaElement>(selector)

  if (content === null) {
    existing?.remove()
    return
  }

  if (existing) {
    existing.setAttribute('content', content)
    return
  }

  const element = doc.createElement('meta')
  element.setAttribute(attribute, key)
  element.setAttribute('content', content)
  doc.head.append(element)
}

function upsertLink(doc: Document, rel: string, href: string | null): void {
  const selector = `link[rel="${rel}"]`
  const existing = doc.head.querySelector<HTMLLinkElement>(selector)

  if (href === null) {
    existing?.remove()
    return
  }

  if (existing) {
    existing.setAttribute('href', href)
    return
  }

  const element = doc.createElement('link')
  element.setAttribute('rel', rel)
  element.setAttribute('href', href)
  doc.head.append(element)
}

function upsertJsonLd(doc: Document, data: Record<string, unknown> | null): void {
  const existing = doc.head.querySelector('script[data-pootd="json-ld"]')

  if (!data) {
    existing?.remove()
    return
  }

  const element = (existing ?? doc.createElement('script')) as HTMLScriptElement
  element.type = 'application/ld+json'
  element.setAttribute('data-pootd', 'json-ld')
  element.textContent = JSON.stringify(data)
  if (!existing) doc.head.append(element)
}

/**
 * Writes one page's metadata into `document.head`. Callers always pass the
 * complete set for the current route, and optional tags are removed when they
 * are absent, so nothing leaks from the previous page.
 */
export function applyPageMeta(meta: PageMeta, doc: Document = document): void {
  const origin = doc.location?.origin ?? ''
  const title = collapseWhitespace(meta.title) || SITE_TITLE
  const description = excerpt(meta.description?.trim() || SITE_DESCRIPTION)
  const type = meta.type ?? 'website'
  const canonical = `${origin}${meta.path.startsWith('/') ? '' : '/'}${meta.path}`
  const image = absoluteUrl(meta.image, origin) ?? absoluteUrl(DEFAULT_OG_IMAGE, origin) ?? ''
  // The alt always describes the image actually used: the page's own image
  // when it has one, otherwise the site card.
  const imageAlt = meta.image ? (meta.imageAlt?.trim() || title) : SITE_IMAGE_ALT

  doc.title = title

  upsertMeta(doc, 'name', 'description', description)
  upsertMeta(doc, 'name', 'robots', meta.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large')

  upsertLink(doc, 'canonical', canonical)

  upsertMeta(doc, 'property', 'og:type', type)
  upsertMeta(doc, 'property', 'og:site_name', SITE_NAME)
  upsertMeta(doc, 'property', 'og:title', title)
  upsertMeta(doc, 'property', 'og:description', description)
  upsertMeta(doc, 'property', 'og:url', canonical)
  upsertMeta(doc, 'property', 'og:image', image)
  upsertMeta(doc, 'property', 'og:image:alt', imageAlt)
  upsertMeta(doc, 'property', 'og:locale', 'ar_AR')
  upsertMeta(doc, 'property', 'article:published_time', meta.publishedTime ?? null)

  upsertMeta(doc, 'name', 'twitter:card', 'summary_large_image')
  upsertMeta(doc, 'name', 'twitter:title', title)
  upsertMeta(doc, 'name', 'twitter:description', description)
  upsertMeta(doc, 'name', 'twitter:image', image)
  upsertMeta(doc, 'name', 'twitter:image:alt', imageAlt)

  upsertJsonLd(doc, meta.jsonLd ?? null)
}

/** `https://schema.org` block for a post page. */
export function postJsonLd({
  content,
  createdAt,
  updatedAt,
  url,
  author,
  authorUrl,
  image,
  likeCount,
  commentCount,
}: {
  content: string
  createdAt: string
  updatedAt: string
  url: string
  author: { display_name: string; username: string; avatar_url?: string }
  /** Absolute profile URL of the author. */
  authorUrl: string
  image?: string | null
  likeCount?: number
  commentCount?: number
}): Record<string, unknown> {
  const origin = new URL(url).origin
  const body = collapseWhitespace(content)
  const absoluteImage = absoluteUrl(image, origin)

  return {
    '@context': 'https://schema.org',
    '@type': 'DiscussionForumPosting',
    headline: excerpt(content, 110),
    articleBody: body,
    datePublished: createdAt,
    dateModified: updatedAt,
    url,
    inLanguage: 'ar',
    ...(absoluteImage ? { image: absoluteImage } : {}),
    author: {
      '@type': 'Person',
      name: author.display_name,
      alternateName: `@${author.username}`,
      url: authorUrl,
      ...(absoluteUrl(author.avatar_url, origin)
        ? { image: absoluteUrl(author.avatar_url, origin) as string }
        : {}),
    },
    ...(typeof likeCount === 'number' || typeof commentCount === 'number'
      ? {
          interactionStatistic: [
            {
              '@type': 'InteractionCounter',
              interactionType: 'https://schema.org/LikeAction',
              userInteractionCount: likeCount ?? 0,
            },
            {
              '@type': 'InteractionCounter',
              interactionType: 'https://schema.org/CommentAction',
              userInteractionCount: commentCount ?? 0,
            },
          ],
        }
      : {}),
  }
}

/** `https://schema.org/Person` block for a profile page. */
export function profileJsonLd({
  displayName,
  username,
  bio,
  avatarUrl,
  url,
}: {
  displayName: string
  username: string
  bio?: string
  avatarUrl?: string
  url: string
}): Record<string, unknown> {
  const origin = new URL(url).origin
  const absoluteAvatar = absoluteUrl(avatarUrl, origin)

  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: displayName,
    alternateName: `@${username}`,
    url,
    ...(bio ? { description: collapseWhitespace(bio) } : {}),
    ...(absoluteAvatar ? { image: absoluteAvatar } : {}),
  }
}

/** `https://schema.org/CollectionPage` block for a tag page. */
export function tagJsonLd(tag: string, url: string, siteUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `#${tag}`,
    description: `منشورات المجتمع عن #${tag} على بوتد.`,
    url,
    inLanguage: 'ar',
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: siteUrl },
  }
}
