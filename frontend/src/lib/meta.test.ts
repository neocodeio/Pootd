import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_OG_IMAGE,
  SITE_DESCRIPTION,
  SITE_IMAGE_ALT,
  absoluteUrl,
  applyPageMeta,
  excerpt,
  postJsonLd,
} from '@/lib/meta'

describe('excerpt', () => {
  it('collapses whitespace and keeps short text intact', () => {
    expect(excerpt('  سطر\n\nثاني   هنا  ')).toBe('سطر ثاني هنا')
  })

  it('cuts at a word boundary and marks the cut', () => {
    const text = 'كلمة '.repeat(60)
    const result = excerpt(text, 40)

    expect(result.endsWith('…')).toBe(true)
    expect(result.length).toBeLessThanOrEqual(40)
    expect(result).not.toMatch(/\s…$/)
  })

  it('drops trailing punctuation before the ellipsis', () => {
    expect(excerpt('نص، نهاية', 5)).toBe('نص…')
  })

  it('never leaves a dangling ellipsis on empty text', () => {
    expect(excerpt('   ')).toBe('')
  })
})

describe('absoluteUrl', () => {
  it('returns absolute urls untouched', () => {
    expect(absoluteUrl('https://cdn.example/a.png', 'https://pootd.com')).toBe(
      'https://cdn.example/a.png',
    )
  })

  it('prefixes site-relative paths and trims the origin slash', () => {
    expect(absoluteUrl('/pwa-512.png', 'https://pootd.com/')).toBe(
      'https://pootd.com/pwa-512.png',
    )
    expect(absoluteUrl('pwa-512.png', 'https://pootd.com')).toBe(
      'https://pootd.com/pwa-512.png',
    )
  })

  it('returns null for empty values', () => {
    expect(absoluteUrl(null, 'https://pootd.com')).toBeNull()
    expect(absoluteUrl('', 'https://pootd.com')).toBeNull()
  })
})

describe('applyPageMeta', () => {
  const origin = window.location.origin

  const meta = (key: string) =>
    document.head.querySelector<HTMLMetaElement>(`meta[name="${key}"], meta[property="${key}"]`)
      ?.content ?? null

  beforeEach(() => {
    document.head.innerHTML = ''
  })

  it('writes the title, description, canonical and social tags', () => {
    applyPageMeta({
      title: 'خالد (@khalid) — بوتد',
      description: 'منشور تجريبي',
      path: '/p/abc',
      type: 'article',
      publishedTime: '2026-11-15T10:00:00.000Z',
    })

    expect(document.title).toBe('خالد (@khalid) — بوتد')
    expect(meta('description')).toBe('منشور تجريبي')
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${origin}/p/abc`,
    )
    expect(meta('og:url')).toBe(`${origin}/p/abc`)
    expect(meta('og:type')).toBe('article')
    expect(meta('og:title')).toBe('خالد (@khalid) — بوتد')
    expect(meta('og:image')).toBe(`${origin}${DEFAULT_OG_IMAGE}`)
    expect(meta('article:published_time')).toBe('2026-11-15T10:00:00.000Z')
    expect(meta('twitter:card')).toBe('summary_large_image')
    expect(meta('robots')).toContain('index')
    expect(meta('og:image:alt')).toBe(SITE_IMAGE_ALT)
  })

  it('uses the page image and its own alt text when a page overrides it', () => {
    applyPageMeta({
      title: 'خالد (@khalid) — بوتد',
      description: 'منشور تجريبي',
      path: '/p/abc',
      type: 'article',
      image: 'https://cdn.example/x.png',
      imageAlt: 'صورة المنشور',
    })

    expect(meta('og:image')).toBe('https://cdn.example/x.png')
    expect(meta('og:image:alt')).toBe('صورة المنشور')
    expect(meta('twitter:image:alt')).toBe('صورة المنشور')
  })

  it('falls back to the site card alt when no page image is set', () => {
    applyPageMeta({ title: 'مقدمة — بوتد', description: 'مقدمة', path: '/explore', image: null })

    expect(meta('og:image:alt')).toBe(SITE_IMAGE_ALT)
    expect(meta('twitter:image:alt')).toBe(SITE_IMAGE_ALT)
  })

  it('falls back to the site description and marks private pages noindex', () => {
    applyPageMeta({ title: 'الإعدادات — بوتد', path: '/settings', noindex: true })

    expect(meta('description')).toBe(SITE_DESCRIPTION)
    expect(meta('robots')).toBe('noindex, nofollow')
  })

  it('replaces the previous route instead of stacking tags', () => {
    applyPageMeta({ title: 'أ', path: '/p/1', publishedTime: '2026-01-01T00:00:00.000Z' })
    applyPageMeta({ title: 'ب', path: '/explore', image: 'https://cdn.example/x.png' })

    expect(document.title).toBe('ب')
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(document.head.querySelectorAll('meta[property="og:title"]')).toHaveLength(1)
    expect(meta('article:published_time')).toBeNull()
    expect(meta('og:image')).toBe('https://cdn.example/x.png')
  })

  it('writes and clears the JSON-LD block', () => {
    applyPageMeta({
      title: 'منشور — بوتد',
      path: '/p/1',
      jsonLd: postJsonLd({
        content: 'محتوى',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        url: `${origin}/p/1`,
        authorUrl: `${origin}/u/amin`,
        author: { display_name: 'أمين', username: 'amin', avatar_url: '/me.png' },
      }),
    })

    const script = document.head.querySelector('script[data-pootd="json-ld"]')
    const data = JSON.parse(script?.textContent ?? '{}')
    expect(data['@type']).toBe('DiscussionForumPosting')
    expect(data.author.url).toBe(`${origin}/u/amin`)
    expect(data.author.image).toBe(`${origin}/me.png`)

    applyPageMeta({ title: 'الرئيسية — بوتد', path: '/' })
    expect(document.head.querySelector('script[data-pootd="json-ld"]')).toBeNull()
  })
})
