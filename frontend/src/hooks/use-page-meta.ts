import { useEffect } from 'react'
import { applyPageMeta, type PageMeta } from '@/lib/meta'

/**
 * Applies one route's metadata to `document.head`.
 *
 * Pass `null` while the data a page's title depends on is still loading: that
 * leaves whatever the server rendered (`api/og.js`) or the previous route put
 * there, instead of flashing a generic title and confusing crawlers that run
 * JavaScript.
 */
export function usePageMeta(meta: PageMeta | null): void {
  // Serialising keeps the effect from re-running on every render (page data is
  // rebuilt into a fresh object each time) while still reacting to real changes.
  const serialized = meta ? JSON.stringify(meta) : null

  useEffect(() => {
    if (!serialized) return
    applyPageMeta(JSON.parse(serialized) as PageMeta)
  }, [serialized])
}
