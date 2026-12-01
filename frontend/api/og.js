/**
 * Per-URL HTML for link previews and crawlers.
 *
 * Vercel rewrites `/p/:id`, `/u/:username` and `/tags/:tag` here before the
 * filesystem handler, so the response is the SPA shell with the head replaced.
 * Titles, descriptions and JSON-LD mirror `src/lib/meta.ts` — keep them in
 * sync when either side changes.
 */
const DEFAULT_IMAGE = '/og-default.png'
const DEFAULT_IMAGE_WIDTH = 1200
const DEFAULT_IMAGE_HEIGHT = 630
const DEFAULT_DESCRIPTION =
  'بوتد مجتمع عربي للأمن السيبراني. شارك اكتشافاتك، اسأل، وتواصل مع ناس تشبهك.'
const DESCRIPTION_LIMIT = 160
const CACHE = 'public, s-maxage=300, stale-while-revalidate=600'

function env(name) {
  return process.env[name]?.trim() ?? ''
}

function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  )
}

function cleanText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Same cut-off rule as `excerpt` in `src/lib/meta.ts`. */
function excerpt(value, limit = DESCRIPTION_LIMIT) {
  const text = cleanText(value)
  if (text.length <= limit) return text

  const cut = text.slice(0, limit - 1)
  const boundary = cut.lastIndexOf(' ')
  const trimmed = boundary > limit * 0.6 ? cut.slice(0, boundary) : cut
  return `${trimmed.replace(/[\s،.,؛:!?-]+$/u, '')}…`
}

function absoluteUrl(value, origin) {
  if (!value) return `${origin}${DEFAULT_IMAGE}`
  if (/^https?:\/\//i.test(value)) return value
  return `${origin}${value.startsWith('/') ? '' : '/'}${value}`
}

function supabaseConfig() {
  return {
    url: (env('VITE_SUPABASE_URL') || env('SUPABASE_URL')).replace(/\/+$/, ''),
    key: env('VITE_SUPABASE_ANON_KEY') || env('SUPABASE_ANON_KEY'),
  }
}

/**
 * Returns the first row, `null` when nothing matched, and throws when the
 * request itself failed — a network blip must not be reported as a 404.
 */
async function fetchRow(path, params) {
  const { url, key } = supabaseConfig()
  if (!url || !key) return null

  const response = await fetch(`${url}/rest/v1/${path}?${params.toString()}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  })

  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`)
  const rows = await response.json()
  return Array.isArray(rows) ? (rows[0] ?? null) : null
}

function postJsonLd(row, origin, author, image) {
  return {
    '@context': 'https://schema.org',
    '@type': 'DiscussionForumPosting',
    headline: excerpt(row.content, 110),
    articleBody: cleanText(row.content),
    datePublished: row.created_at,
    dateModified: row.updated_at ?? row.created_at,
    url: `${origin}/p/${encodeURIComponent(row.id)}`,
    inLanguage: 'ar',
    image,
    author: {
      '@type': 'Person',
      name: author.display_name || author.username || 'عضو بوتد',
      alternateName: `@${author.username ?? 'pootd'}`,
      url: `${origin}/u/${encodeURIComponent(author.username ?? '')}`,
      ...(author.avatar_url ? { image: absoluteUrl(author.avatar_url, origin) } : {}),
    },
    interactionStatistic: [
      {
        '@type': 'InteractionCounter',
        interactionType: 'https://schema.org/LikeAction',
        userInteractionCount: row.like_count ?? 0,
      },
      {
        '@type': 'InteractionCounter',
        interactionType: 'https://schema.org/CommentAction',
        userInteractionCount: row.comment_count ?? 0,
      },
    ],
  }
}

async function buildMeta(type, value, origin) {
  if (type === 'post' && value) {
    const row = await fetchRow(
      'posts',
      new URLSearchParams({
        id: `eq.${value}`,
        select:
          'id,content,image_url,created_at,updated_at,like_count,comment_count,author:profiles!posts_author_id_fkey(display_name,username,avatar_url)',
        limit: '1',
      }),
    )
    if (!row) return null

    const author = row.author ?? {}
    const image = absoluteUrl(row.image_url || author.avatar_url, origin)
    const title = `${author.display_name || 'منشور'} (@${author.username || 'pootd'}) — بوتد`
    const imageAlt = row.image_url
      ? `صورة مرفقة بمنشور ${author.display_name || 'منشور'}`
      : `صورة ${author.display_name || 'منشور'} على بوتد`

    return {
      type: 'article',
      title,
      description: excerpt(row.content) || DEFAULT_DESCRIPTION,
      path: `/p/${encodeURIComponent(value)}`,
      image,
      imageAlt,
      published: row.created_at,
      jsonLd: postJsonLd(row, origin, author, image),
    }
  }

  if (type === 'profile' && value) {
    const row = await fetchRow(
      'profiles',
      new URLSearchParams({
        username: `eq.${value.toLowerCase()}`,
        select: 'username,display_name,bio,avatar_url',
        limit: '1',
      }),
    )
    if (!row) return null

    const image = absoluteUrl(row.avatar_url, origin)

    return {
      type: 'profile',
      title: `${row.display_name || row.username} (@${row.username}) — بوتد`,
      description: excerpt(row.bio) || DEFAULT_DESCRIPTION,
      path: `/u/${encodeURIComponent(row.username)}`,
      image,
      imageAlt: `صورة ${row.display_name || row.username}`,
      profileUsername: row.username,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: row.display_name || row.username,
        alternateName: `@${row.username}`,
        url: `${origin}/u/${encodeURIComponent(row.username)}`,
        ...(row.bio ? { description: cleanText(row.bio) } : {}),
        image,
      },
    }
  }

  if (type === 'tag' && value) {
    const tag = value.toLowerCase()

    return {
      type: 'website',
      title: `#${tag} — بوتد`,
      description: `منشورات المجتمع عن #${tag} على بوتد.`,
      path: `/tags/${encodeURIComponent(tag)}`,
      image: absoluteUrl(DEFAULT_IMAGE, origin),
      imageAlt: 'بوتد — مجتمع الأمن السيبراني العربي',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `#${tag}`,
        description: `منشورات المجتمع عن #${tag} على بوتد.`,
        url: `${origin}/tags/${encodeURIComponent(tag)}`,
        inLanguage: 'ar',
        isPartOf: { '@type': 'WebSite', name: 'بوتد', url: origin },
      },
    }
  }

  return null
}

/** A real 404 status for a deleted post or an unknown member. */
function missingMeta(type, value, origin) {
  const isProfile = type === 'profile'

  return {
    type: 'website',
    title: isProfile ? 'العضو غير موجود — بوتد' : 'المنشور غير موجود — بوتد',
    description: isProfile
      ? 'ربما تغيّر اسم المستخدم، أو أن الحساب غير موجود.'
      : 'ربما حُذف المنشور، أو أن الرابط غير صحيح.',
    path: `${isProfile ? '/u' : '/p'}/${encodeURIComponent(value ?? '')}`,
    image: absoluteUrl(DEFAULT_IMAGE, origin),
    imageAlt: 'بوتد — مجتمع الأمن السيبراني العربي',
    noindex: true,
  }
}

function renderMeta(meta) {
  const canonical = `${meta.origin}${meta.path}`
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="${meta.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}" />`,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:type" content="${escapeHtml(meta.type)}" />`,
    '<meta property="og:site_name" content="بوتد" />',
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:image" content="${escapeHtml(meta.image)}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(meta.imageAlt)}" />`,
    '<meta property="og:locale" content="ar_AR" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(meta.image)}" />`,
  ]

  if (meta.image.endsWith(DEFAULT_IMAGE)) {
    tags.push(
      `<meta property="og:image:width" content="${DEFAULT_IMAGE_WIDTH}" />`,
      `<meta property="og:image:height" content="${DEFAULT_IMAGE_HEIGHT}" />`,
    )
  }

  if (meta.published) {
    tags.push(
      `<meta property="article:published_time" content="${escapeHtml(meta.published)}" />`,
    )
  }

  if (meta.profileUsername) {
    tags.push(
      `<meta property="profile:username" content="${escapeHtml(meta.profileUsername)}" />`,
    )
  }

  if (meta.jsonLd) {
    const json = JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')
    tags.push(`<script type="application/ld+json">${json}</script>`)
  }

  return tags.join('\n    ')
}

function injectMeta(html, meta) {
  const withoutOldMeta = html
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
    .replace(
      /<meta\b[^>]*(?:name|property)\s*=\s*["'](?:description|robots|og:[^"']+|twitter:[^"']+|article:[^"']+|profile:[^"']+)["'][^>]*>/gi,
      '',
    )
    .replace(/<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/gi, '')
    .replace(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '')

  return withoutOldMeta.replace(
    /<\/head>/i,
    `${renderMeta(meta)}\n  </head>`,
  )
}

async function loadIndex(origin) {
  const response = await fetch(`${origin}/index.html`, { cache: 'no-store' })
  if (!response.ok) throw new Error('index.html is unavailable')
  return response.text()
}

function sendHtml(response, html, status = 200, cache = CACHE) {
  response.statusCode = status
  response.setHeader('Content-Type', 'text/html; charset=utf-8')
  response.setHeader('Cache-Control', cache)
  response.end(html)
}

function first(value) {
  return Array.isArray(value) ? value[0] : value
}

export default async function handler(request, response) {
  const type = first(request.query?.type)
  const id = first(request.query?.id)
  const username = first(request.query?.username)
  const tag = first(request.query?.tag)
  const value = type === 'post' ? id : type === 'profile' ? username : tag

  const protocol = request.headers['x-forwarded-proto'] || 'https'
  const host = request.headers['x-forwarded-host'] || request.headers.host
  const origin = env('PUBLIC_SITE_URL').replace(/\/+$/, '') || `${protocol}://${host}`

  try {
    let meta = null
    let degraded = false

    try {
      meta = await buildMeta(type, value, origin)
    } catch (error) {
      // Supabase unreachable: serve the shell rather than a wrong 404.
      degraded = true
      console.error(error)
    }

    if (!meta) {
      if (degraded) {
        sendHtml(response, await loadIndex(origin), 200, 'no-store')
        return
      }

      const missing = type === 'post' || type === 'profile'
      const fallback = missing
        ? missingMeta(type, value, origin)
        : { title: 'بوتد — مجتمع الأمن السيبراني العربي', description: DEFAULT_DESCRIPTION, path: '/', type: 'website', image: absoluteUrl(DEFAULT_IMAGE, origin), imageAlt: 'بوتد' }

      sendHtml(
        response,
        injectMeta(await loadIndex(origin), { ...fallback, origin }),
        missing ? 404 : 200,
        missing ? 'public, s-maxage=60' : CACHE,
      )
      return
    }

    sendHtml(response, injectMeta(await loadIndex(origin), { ...meta, origin }))
  } catch (error) {
    console.error(error)
    try {
      sendHtml(response, await loadIndex(origin), 200, 'no-store')
    } catch {
      response.statusCode = 502
      response.end('Bad gateway')
    }
  }
}
