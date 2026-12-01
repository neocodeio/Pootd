import fs from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import type { Plugin } from 'vite'

/**
 * Stamps a build id into the copied `dist/sw.js`, so every deploy ships a new
 * cache name and the old caches are dropped on activate.
 */
function serviceWorkerVersion(): Plugin {
  return {
    name: 'pootd-sw-version',
    apply: 'build',
    closeBundle() {
      const file = path.resolve(import.meta.dirname, 'dist/sw.js')
      if (!fs.existsSync(file)) return

      const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
      const source = fs.readFileSync(file, 'utf8')
      fs.writeFileSync(file, source.replaceAll('__POOTD_VERSION__', stamp))
    },
  }
}

/* -------------------------------------------------------------------------- */
/* robots.txt + sitemap.xml                                                    */
/* -------------------------------------------------------------------------- */

/** Canonical origin of the deploy, or `''` when nothing configured it. */
function siteOrigin(env: Record<string, string>): string {
  const candidates = [
    env.PUBLIC_SITE_URL,
    env.VITE_SITE_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : '',
    env.VERCEL_URL ? `https://${env.VERCEL_URL}` : '',
  ]

  for (const candidate of candidates) {
    const value = (candidate ?? '').trim().replace(/\/+$/, '')
    if (value) return value
  }
  return ''
}

function escapeXml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&apos;',
      })[character] as string,
  )
}

type UrlEntry = { loc: string; lastmod?: string; changefreq?: string; priority?: string }

function renderSitemap(entries: UrlEntry[]): string {
  const urls = entries.map((entry) => {
    const parts = [`    <loc>${escapeXml(entry.loc)}</loc>`]
    if (entry.lastmod) parts.push(`    <lastmod>${escapeXml(entry.lastmod.slice(0, 10))}</lastmod>`)
    if (entry.changefreq) parts.push(`    <changefreq>${entry.changefreq}</changefreq>`)
    if (entry.priority) parts.push(`    <priority>${entry.priority}</priority>`)
    return `  <url>\n${parts.join('\n')}\n  </url>`
  })

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

function renderRobots(origin: string): string {
  const lines = [
    'User-agent: *',
    'Allow: /',
    '',
    '# Private surfaces: these render personal data and are marked noindex.',
    'Disallow: /activity',
    'Disallow: /notifications',
    'Disallow: /settings',
    'Disallow: /login',
    'Disallow: /signup',
    'Disallow: /verify',
    'Disallow: /reset',
    '',
  ]

  if (origin) lines.push(`Sitemap: ${origin}/sitemap.xml`, '')
  return lines.join('\n')
}

async function restRows<T>(
  baseUrl: string,
  key: string,
  resource: string,
  query: Record<string, string>,
): Promise<T[]> {
  const search = new URLSearchParams(query).toString()
  const response = await fetch(`${baseUrl}/rest/v1/${resource}?${search}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  })

  if (!response.ok) throw new Error(`${resource}: HTTP ${response.status}`)
  const rows = await response.json()
  return Array.isArray(rows) ? (rows as T[]) : []
}

/**
 * Collects every public URL: the two static pages plus the newest posts,
 * profiles and tags straight from Supabase. Failures degrade to the static
 * routes — a sitemap is never worth failing a deploy over.
 */
async function sitemapEntries(origin: string, env: Record<string, string>): Promise<UrlEntry[]> {
  const entries: UrlEntry[] = [
    { loc: `${origin}/`, changefreq: 'hourly', priority: '1.0' },
    { loc: `${origin}/explore`, changefreq: 'daily', priority: '0.8' },
  ]

  const supabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const supabaseKey = (env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || '').trim()
  if (!supabaseUrl || !supabaseKey) {
    console.warn('[pootd-seo] no Supabase credentials: sitemap lists the static routes only')
    return entries
  }

  try {
    const posts = await restRows<{ id: string; created_at: string; tags: string[] | null }>(
      supabaseUrl,
      supabaseKey,
      'posts',
      {
        select: 'id,created_at,tags',
        order: 'created_at.desc',
        limit: '1000',
      },
    )

    for (const post of posts) {
      entries.push({ loc: `${origin}/p/${encodeURIComponent(post.id)}`, lastmod: post.created_at })
    }

    const tags = new Set<string>()
    for (const post of posts) for (const tag of post.tags ?? []) tags.add(tag)

    for (const tag of [...tags].slice(0, 300)) {
      entries.push({ loc: `${origin}/tags/${encodeURIComponent(tag)}`, changefreq: 'daily', priority: '0.6' })
    }

    const profiles = await restRows<{ username: string; updated_at: string | null }>(
      supabaseUrl,
      supabaseKey,
      'profiles',
      {
        select: 'username,updated_at',
        order: 'followers_count.desc',
        limit: '500',
      },
    )

    for (const profile of profiles) {
      entries.push({
        loc: `${origin}/u/${encodeURIComponent(profile.username)}`,
        lastmod: profile.updated_at ?? undefined,
        changefreq: 'weekly',
        priority: '0.5',
      })
    }
  } catch (error) {
    console.warn(`[pootd-seo] sitemap is static only: ${(error as Error).message}`)
  }

  return entries
}

/**
 * Writes `robots.txt` and `sitemap.xml` next to the build. `/p/:id`,
 * `/u/:username` and `/tags/:tag` are already answered by `api/og.js` (Vercel
 * rewrites land there before the filesystem), so nothing per-post is generated
 * here — the sitemap just points crawlers at those live URLs.
 */
function seoArtifacts(env: Record<string, string>): Plugin {
  return {
    name: 'pootd-seo',
    apply: 'build',
    /**
     * Preview bots (X, WhatsApp, Telegram) do not resolve relative `og:image`
     * paths, so the static shell gets absolute image URLs once the canonical
     * origin is known. No canonical/og:url is written here: non-prerendered
     * routes such as `/explore` share this shell and must not claim to be the
     * homepage.
     */
    transformIndexHtml(html) {
      const origin = siteOrigin(env)
      if (!origin) return html

      return html.replace(
        /(<meta\s+(?:property|name)="(?:og|twitter):image"\s+content=")\/([^"]*)(")/g,
        `$1${origin}/$2$3`,
      )
    },
    async closeBundle() {
      const outDir = path.resolve(import.meta.dirname, 'dist')
      if (!fs.existsSync(outDir)) return

      const origin = siteOrigin(env)

      fs.writeFileSync(path.join(outDir, 'robots.txt'), renderRobots(origin), 'utf8')

      if (!origin) {
        console.warn(
          '[pootd-seo] robots.txt written without a sitemap: set PUBLIC_SITE_URL to the canonical domain',
        )
        return
      }

      const entries = await sitemapEntries(origin, env)
      fs.writeFileSync(path.join(outDir, 'sitemap.xml'), renderSitemap(entries), 'utf8')
      console.log(`[pootd-seo] sitemap.xml with ${entries.length} urls for ${origin}`)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '')

  return {
    plugins: [react(), tailwindcss(), serviceWorkerVersion(), seoArtifacts(env)],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
  }
})
