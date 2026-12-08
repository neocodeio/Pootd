# Pootd — agent guide

Pootd is an Arabic-first (RTL) cybersecurity community. The UI is a minimal,
quiet, monochrome product: near-black surfaces in dark mode, near-white in light
mode, one accent (the red like heart) and nothing else colourful.

## The one rule

**Do not redesign the UI.** The layout below is the approved design and the
owner has rejected a redesign of it before. Extend it, fix bugs in it, add
features inside it — but keep the visual language and the spacing.

If a request sounds like "make it look nicer / redesign / modernise", treat it
as *"match the reference spec below exactly"* and ask before changing
structure.

## Golden reference

`docs/reference/feed-1920-dark.png` is the owner's approved target: the
logged-in feed at a 1920px viewport in dark mode (1919×941 capture). Every
radius, height and gap below was measured from that file. When something looks
off, compare against the image — not against taste. Do not re-crop, re-tint or
"improve" it.

Measured geometry at 1920px (dark):

| Element | Measurement |
| --- | --- |
| Header row | border at `y 62`, content `h-16` |
| Nav active pill | `94×36`, fully rounded, `px-3.5 py-2`, `bg-secondary` |
| Create button | `120×40`, fully rounded, `px-5`, `bg-primary` |
| Brand wordmark | `120×28` visible (`h-7`), tagline `91px` wide under it |
| Page title | 24px / 700 weight |
| Tabs track | `139×32`, fully rounded; active pill `70×25`, fully rounded |
| Composer card | `624×234` in the reference (`195` now — the tag row is gone) |
| Composer textarea | `96px` tall (one line), divider 169px from card top |
| Publish pill | `69×30`, fully rounded |
| Post card | `624×195` (one-line post), radius 18px |
| Action row buttons | `32px` tall, fully rounded |

## Owner overrides (apply on top of the reference)

These are deliberate deviations from `docs/reference/feed-1920-dark.png`. Do
not "fix" them back without asking:

- The feed page title is **not rendered**: keep `<h1 className="sr-only">
  الرئيسية</h1>` for screen readers only. The subtitle is **not rendered** any
  more; the sticky tab strip (`h-12`, underline, see «Feed scopes») is the header.
- The composer keyboard hint ("Ctrl + Enter للنشر") is **not rendered**; the
  footer shows only the `0/4000` counter (submitting with Ctrl/⌘+Enter still
  works).
- The liked heart is **red** (`--like`), not white as in the reference image.
- **Hashtags are inline, not a separate tag row.** The composer has no tag
  input and posts have no tag pills under the text. The author types `#tag`
  inside the post, it stays exactly where they typed it, and it renders in
  `--tag` blue: Latin hashtags link to `/tags/:tag`, Arabic or otherwise
  unstorable hashtags are highlighted but not linked. The `tags` column in the
  database is still populated by parsing the content (`extractTags` in
  `lib/validation.ts`) so trending tags, tag pages and search keep working.
- **The header carries a notifications bell** next to the theme toggle (desktop
  and mobile). It is the only approved addition to the reference header; it may
  shift the create button a few pixels. The unread badge is monochrome
  (`bg-foreground text-background`), never `--like` red.
- **Search lives on Explore.** The search field and its results are part of the
  Explore page (`/explore?q=…`); `/search` redirects there with the query
  intact and the old search page is gone. The header nav is therefore
  الرئيسية / استكشف / ملفي, with نشاطي (`ChartAnalysisIcon`, → `/activity`) added
  between استكشف and ملفي for a signed-in member. The mobile bottom bar is four
  cells for a guest (الرئيسية، استكشف، أنشئ، دخول) and five for a member
  (الرئيسية، استكشف، أنشئ، نشاطي، حسابي). The desktop chrome (header, footer,
  `lg:pb-12`, the mobile-bar swap) still starts at `lg`; below it the compact
  mobile header and bottom nav are used.

- **The platform now runs a three-column shell** (facelift approved against
  `docs/reference/` imagery; the owner's colours — monochrome surfaces, `--like`
  heart, `--tag` hashtags — are kept). On desktop (≥`lg`) the page is a centred
  row of three columns, in reading order start → end:
  1. **Start edge (right)** — `components/layout/sidebar.tsx` (`sticky top-0
     h-svh w-232px`): the wordmark + tagline, a vertical pill list
     (الرئيسية / استكشف / نشاطي / ملفي / الإشعارات / الرسائل / الإعدادات — the
     latter only for signed-in members), then the «أنشئ منشور» primary pill, the
     account menu (its name carries the verified/founder mark, see «Verified
     badge») or the login pill at the start edge, the theme toggle at the **end
     edge** of that row (the far left, `flex-1` account + `shrink-0` toggle) and
     the footer line.
  2. **Middle** — the content column (`max-w-[640px]`), where the feed, dashboard,
     profile, post, explore, activity, messages and settings pages render. Feed
     headers are sticky bars (`lg:top-0`) with the underline tab strip and a
     search shortcut.
  3. **End edge (left)** — `components/layout/discovery-rail.tsx` (`xl:` only,
     `w-280px`), sticky: the search entry, «الرائج الآن», «أبرز الأعضاء», and the
     guest join card.
  Below `lg` the compact mobile header and the bottom bar replace the side
  columns. Nothing renders in the old fixed desktop header any more; the bottom
  of the sidebar carries the footer line.

  `الرسائل` is a **real destination**: signed-in members see it between
  الإشعارات and الإعدادات as a normal `SidebarLink` to `/messages`, with the
  same monochrome unread badge as الإشعارات (never `--like` red). Guests never
  see the row. The mobile header carries an inbox shortcut with the same badge
  (next to the notification bell) and the mobile bar stays five cells.

## Reference layout (approved)

| Element | Spec |
| --- | --- |
| Page background | `bg-background` — flat, no gradients, no shadows on the page |
| Header | `h-16`, `max-w-5xl`, `px-6`, `border-b border-border/80`, `bg-background/80 backdrop-blur-xl` |
| Header start group (left) | theme toggle → "أنشئ منشور" pill → user avatar (`size-11`) |
| Header end group (right) | brand lockup → nav (الرئيسية / استكشف / ملفي, plus نشاطي for a signed-in member) |
| Header nav | `gap-1`; items `h-9 rounded-full px-3.5 py-2 gap-2 text-sm font-medium`, icon `size-4`; active item `bg-secondary` |
| Brand lockup | wordmark `h-7` (`120×28`) + tagline `مجتمع الأمن السيبراني` at `text-[11px]` with `mt-1`, aligned to the end edge |
| Create button | `h-10 rounded-full px-5`, primary fill, `PencilEdit02Icon` + "أنشئ منشور" |
| Feed column | `max-w-[640px]` content column (facelift) centred in the page shell |
| Page header | feed: sticky tab strip (underlined, search shortcut) — no visible title/subtitle (see overrides); other pages: title `text-2xl font-bold tracking-tight` + subtitle `text-sm` |
| Segmented tabs | **superseded**: the feed now uses the underline tab strip — `components/ui/tab-bar.tsx`, `h-12`, hairline `border-border/70`, active tab underlined (`-mb-px` over the hairline), same for profile/notifications strips |
| Cards | `rounded-2xl border border-border bg-card`, `p-4 sm:p-5` |
| Footer | hidden below `lg`, single row, `text-xs text-muted-foreground` |
| Page shell (facelift) | Three columns, centred (`max-w-[1280px] gap-6 px-0 lg:px-6 xl:gap-8`); start edge (right) sidebar `w-232px` sticky `h-svh`, middle feed column `max-w-[640px]`, end edge (left) discovery rail `w-280px` sticky only at `xl+`. The content column carries the two side lines (`border-s`/`border-e` at `border-border/70`) **plus** an inner horizontal gutter (`px-4 sm:px-6`), so no page content ever touches the line: the gap between the line and the content is `border + padding` (25px desktop ≥sm, 17px mobile <sm); the gap holds for every page that renders through `<main>` (probe-verified). Below `lg` the shell drops its outer padding (`px-0 lg:px-6`), so the column runs from viewport edge to viewport edge and its two side lines sit on those edges — never a strip of page background beside the lines; the inner gutter is what keeps the text off them. From `lg` up the `lg:px-6` (plus the sidebar) puts the padding back. Structural hairlines are the one exception: the feed header, the composer separator, the post-list dividers and the tab strips take the paired `bleed-x`/`gutter-x` utilities, so the rule itself runs from side line to side line while its text keeps the gutter |

Consistency rules that hold across every page: page bodies stack their blocks
with `space-y-6`; every page title is `text-2xl font-bold tracking-tight` (the
profile name is `text-lg sm:text-xl font-semibold`, auth card headings
`text-xl font-semibold`); every tab strip is `h-12` via `TabBar`; interactive
pills are `rounded-full` (including `xs`/`sm` buttons and icon-only buttons) and
panels are `rounded-2xl`; every clickable icon has at least a 24px hit area
(`size-6`) — no bare 14–18px icon buttons.

## Feed scopes (approved)

`pages/feed.tsx` keeps **one** tab strip with three tabs, in this order:
**الأحدث / أتابعهم / الأعلى** (`components/ui/tab-bar.tsx` → `TabBar`/`Tab`).
The strip is the feed's sticky header bar: full width, `h-12`, bottom hairline
(`border-border/70`), active tab underlined with `--foreground` (`-mb-px` over
the hairline). The `الأحدث` tab stays the default — the whole community, newest
first — `الأعلى` is unchanged (most liked), and `أتابعهم` is the member's own
timeline.

- `أتابعهم` only renders for a signed-in member; a guest sees two tabs, and the
  scope falls back to `الأحدث` if they sign out while it is selected.
- The header bar carries a search shortcut (`Search01Icon` → `/explore`) on the
  end edge, and the subtitle that used to sit under the tabs is **no longer
  rendered** (the tabs speak for themselves). The screen-reader-only
  `<h1 className="sr-only">الرئيسية</h1>` stays.
- The following timeline is the posts of the members you follow **plus your
  own**, newest first, infinite-scrolled like every other feed. PostgREST cannot
  subquery `follows`, so `useFollowingFeed` loads the follow ids first
  (`getFollowingIds`) and hands them to `getFeed({ authorIds })`. Lists longer
  than 120 ids are split into parallel `in.()` chunks and merged back into one
  page by `lib/feed.ts` (dedupe + the same ordering SQL used), so the request
  URL never outgrows PostgREST's limit.
- The follow ids are part of the query key, so following or unfollowing swaps in
  a fresh timeline on its own; the existing `['feed']` invalidations (new post,
  like, delete) already cover this timeline.
- Empty states: nobody followed → «لم تتابع أحدًا بعد» with an «استكشف الأعضاء»
  pill to `/explore`; follows but no posts → «ما فيه منشورات من متابعاتك بعد».
- Subtitles: الأحدث «آخر ما ينشره المجتمع.»، أتابعهم «آخر ما ينشره من تتابعهم.»،
  الأعلى «المنشورات الأكثر إعجابًا.». **None of these are rendered any more** —
  the feed header is just the sticky tab strip.
- The header row is the sticky feed header (tab strip + search shortcut, see
  «Feed scopes»). It still fits a 390px viewport (tabs + search); on very narrow
  screens the strip wraps instead of the tabs breaking.

## Explore page (approved)

`pages/explore.tsx` is the search hub and the discovery page at once:

- Search field first (moved off the removed `/search` page): `Input` with a
  leading `Search01Icon` (`ps-9 pe-11`), a `Loading03Icon` spinner while a
  request is in flight, a `Cancel01Icon` clear button while there is text, and
  the term debounced `350ms` into `?q=` so the URL stays shareable and
  back/forward work. `/search?q=…` redirects to `/explore?q=…`. A term shorter
  than two characters keeps the discovery view (one character shows the
  "اكتب حرفين" hint).
- With an active query it shows member results (`grid gap-2 sm:grid-cols-2` of
  `Card` rows) above the post results (`PostList`), and a single `EmptyState`
  when nothing matches.
- Without a query it shows the discovery stack (`space-y-6`), in this order:
  1. **الرائج الآن** — `TrendingTags` as a ranked `Card` list (`divide-y` rows:
     rank number, `#tag` in `text-tag`, `N منشور`, `ChevronLeftIcon`), last 30
     days, from `get_trending_tags`.
  2. **أبرز الأعضاء** — `TopUsers` / `useTopProfiles`: profiles ordered by the
     trigger-maintained `followers_count` (viewer excluded), row = avatar,
     name + verified badge, `@username · N متابع`, `FollowButton`. The desktop
     discovery rail passes `compact` so the follow control is an icon-only
     `size-9` pill (`aria-label` per username) and the name line never gets
     squeezed; Explore keeps the labelled pill.
  3. **منشورات مميزة** — the `top` feed (most liked) through `PostList`.

## Join card (approved)

`components/join-card.tsx` is the guest call to action at the bottom of the
discovery rail (rendered only when signed out, and the rail itself is `xl:`
only). It replaced the old inline `Card` in `layout/discovery-rail.tsx`:

- Shell: `<section aria-labelledby="join-card-title">` with `shrink-0`,
  `rounded-[22px]`, `border border-border bg-card`, `overflow-hidden isolate`,
  padding `p-5`, **no shadow**. The `shrink-0` is load-bearing: the rail is a
  `h-svh` flex column with `overflow-y-auto`, and `overflow-hidden` zeroes the
  card's automatic minimum height, so without it the card is squashed to a
  fraction of its height and its content spills out.
- Two decorative layers sit behind the content (`aria-hidden`,
  `absolute inset-0`) and are defined in `src/index.css`: `.join-dots` is a
  `15px` grid of `2px` dots at `12%` of `--foreground`, `.join-wash` is a
  radial wash (`85% 85% at 100% 0%`, i.e. the top *start* corner in RTL) at
  `5%`. Both are `color-mix` of the current foreground, so the card is
  monochrome in both themes — never hard-code a gray here.
- Typography: h2 `text-[17px] font-bold leading-7 tracking-tight`
  («انضم إلى النقاش»), then `mt-2` description `text-sm leading-6
  text-muted-foreground` («أنشئ حسابك عشان تشارك، تتعلم، وتتابع أحدث نشاطات
  المجتمع.»). Right-aligned by the RTL document; no `text-right` needed.
- Actions: `mt-5 flex flex-col gap-2` holding two full-width `h-10
  rounded-full` buttons — primary «إنشاء حساب» → `/signup`, `outline`
  «تسجيل الدخول» → `/login`. Only the stock `hover:bg-primary/90` /
  `hover:bg-muted` hover; no transform, no icon, no shadow.
- Measured at 1920×919 (dark): `270×234` — the rail's thin scrollbar takes
  10px of the 280px column — radius `22px`, 1px hairline; gaps title→body `8`,
  body→actions `20`, between the buttons `8`; buttons `228×40`. Light theme:
  card `oklch(1 0 0)`, border `oklch(0.912 0 0)`, primary `oklch(0.145 0 0)`,
  secondary white with the same hairline.
- It is the last rail block, after «أبرز الأعضاء», so at a 919px-tall viewport
  it sits below the fold and needs the rail's own scroll — that is intended.

## Post card anatomy (approved)

```
┌──────────────────────────────────────────────┐
│ [avatar 44px]  Name  ·  @user · قبل 12 دقيقة   ⋯  │   ← ⋯ on the end (left) edge
│                                              │
│        Post content, 15px/leading-8           │
│        with #hashtags in place, blue          │
│                                              │
│   ♡ 1   💬 1   🔗                             │   ← no divider above this row
└──────────────────────────────────────────────┘
```

Rules that must hold:

- Content: `text-[15px] leading-8` (`text-[16px]` on the detail page),
  `text-foreground/95`, `whitespace-pre-wrap break-words`, `dir="auto"`.
  **Text must stay selectable** — never wrap the body in a stretched link.
- **The whole row opens the post.** In a list (`not detail`) a press anywhere on
  the `article` navigates to `/p/:id` through one delegated `onClick`, and the
  row carries `cursor-pointer`. It is delegation, not a stretched overlay link,
  because the body must stay selectable:
  - presses landing on `CARD_INTERACTIVE` keep their own behaviour — `a`,
    `button`, `input`, `textarea`, `select`, `label`, `summary`,
    `[role="menuitem"]`, `[role="button"]`, `[data-slot="tooltip-trigger"]`
    (the verified badge) and `[contenteditable="true"]`;
  - a drag that leaves a selection behind does not navigate, so text can still
    be copied; modified presses (⌘/Ctrl/Shift/Alt) and non-primary buttons are
    left to the browser (open in a new tab, etc.);
  - the detail page passes `detail`, so pressing its body does nothing and the
    card keeps the `rounded-2xl border bg-card` panel instead of the pointer.
- Clamp long posts at `line-clamp-10` and show the "اقرأ المنشور كاملًا" link.
- Hashtags render inline in the content (`PostContent` / `post-content.tsx`)
  in `text-tag` blue, exactly where the author typed them — no pills and no
  tag list after the text. Never re-add a stretched link around the body.
- @mentions also render inline, as monochrome profile links
  (`font-medium text-foreground`, underline on hover) to `/u/:username`. Only
  `@[A-Za-z0-9_]{3,24}` after a non-word boundary counts, so `name@example.com`
  stays plain text. Comments render through the same `PostContent`.
- A post may carry **one optional image**: full-width inside the row,
  `mt-3 rounded-xl border border-border`, `max-h-[32rem] object-contain`,
  clicking opens the shared `ImagePreview` lightbox. Deleting the post deletes
  its `post-images` object too.
- The post row is **flat** (facelift): `article` with no border/radius and
  `py-5` (detail pages keep the `rounded-2xl border bg-card` panel). The list
  renders `divide-y divide-border/70` separators, and skeletons are flat rows.
- Action row: `mt-4 -ms-1 flex items-center gap-0.5`, **no divider**, ghost buttons
  sized `sm`, `h-8 rounded-full px-2.5 text-xs`. Order (start → end):
  like → comments → bookmark → share. The last button opens the share dialog;
  the copy-link action lives in the share dialog only (copy pill), not in the
  `⋯` menu.
- The like heart turns **red** when liked: `fill-like text-like` on the icon
  only (`--like` token). The count stays `text-muted-foreground`. Never use a
  colour other than `--like` for the heart.
- The `⋯` menu is muted and only appears at the end of the header row.
- Edited posts show `· معدّل` next to the timestamp.

## Composer (approved)

- Avatar `size-10` at the start (right) edge, textarea inside a soft field next to it,
  `min-h-16` (`rounded-2xl` field, `bg-secondary/40` fill, `ring-1 ring-border/60`,
  `focus-within:bg-secondary/50`), `text-[15px] leading-7`, `px-1`
  (0 padding clips Arabic glyphs in RTL — keep the 4px).
- Hashtags are typed directly in the textarea as `#tag`; on submit the tags are
  parsed from the content. No tag input row.
- Footer row inside the field: counter `0/4000` on the start edge (the keyboard hint
  stays hidden — see overrides); the `rounded-full px-4` "نشر" pill with the
  `SentIcon` on the end (left) edge. One optional image per post: an
  `ImageAdd01Icon` ghost button beside the counter opens a PNG/JPEG/WebP picker
  (5 MB max); the selected image previews in the field (`max-h-72`, same
  `ImagePreview` lightbox) with a `Cancel01Icon` remove button, and is uploaded
  to `post-images` before the row is inserted. If the insert fails the upload is
  deleted again.
- Submit with `Ctrl/⌘ + Enter` as well as the button; the button is disabled
  while the textarea is empty or a post is in flight.
- The composer wrapper keeps a bottom hairline (`border-b border-border/70`) and
  `py-4`, so it separates the sticky feed header from the first post when signed
  out too.

## OTP code input (approved)

`components/auth/otp-input.tsx` — the email code is **one box per digit**, not
a single field:

- Four boxes, `h-14 w-11`, `rounded-xl`, `border bg-card`, `font-mono text-2xl`,
  `gap-2.5`, centred in the form, `dir="ltr"` so the digits read 1→2→3→4.
- Filled boxes get `border-foreground/30 bg-secondary`; the focused box uses
  the normal input focus ring (`border-foreground/40 ring-3 ring-ring/30`).
- Typing advances, backspace clears and walks back, arrow keys move, and a
  pasted or autofilled code spreads across the boxes. The parent clears the
  row by remounting it with a new `key`.
- Keep `autoComplete="one-time-code"` on the first box, and the group labelled
  "رمز التحقق" for screen readers.

## Typography

- `--font-sans` and `--font-heading` are **Bolton Arabic** (the owner's trial
  set), self-hosted from `public/fonts/bolton/`: 400 regular, 500 medium, and
  one bold cut registered as `font-weight: 600 700` so `font-semibold` is never
  synthesised. The `@font-face` rules live at the top of `src/index.css` and the
  three files are preloaded in `index.html`. The UI only uses those weights; the
  other cuts in `frontend/Bolton_Arabic_Trial/` are not registered.
- IBM Plex Sans Arabic is the fallback and stays self-hosted: `src/main.tsx`
  imports the `@fontsource/ibm-plex-sans` (latin) and
  `@fontsource/ibm-plex-sans-arabic` (arabic) 400/500/600/700 stylesheets.
  **Keep those imports**: without them a glyph Bolton lacks falls back to Segoe
  UI and every Arabic width and height shifts. Do not add a Google Fonts
  `<link>` — it would double-load the family.
- Headings use `font-heading`; the feed title is `text-2xl font-bold
  tracking-tight`.

## Icons

Every icon in the product is a **Hugeicons** icon — `lucide-react` is gone and
must not come back. Data lives in `@hugeicons/core-free-icons` (v4) and is
rendered by `HugeiconsIcon` from `@hugeicons/react`:

```tsx
import { FavouriteIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'

<HugeiconsIcon icon={FavouriteIcon} className="size-4" />
```

- Import the icon data and `HugeiconsIcon` per file; there is no local wrapper.
  `components.json` declares `"iconLibrary": "hugeicons"` for new shadcn pulls.
- Size with the same Tailwind classes as before (`size-4`, `size-5`,
  `size-3.5`). Inside `Button`/`DropdownMenuItem` a bare icon is sized by the
  existing `[&_svg:not([class*='size-'])]:size-4` rule, so no class is needed.
- Keep Hugeicons' native `1.5` stroke for UI icons. Only the verified badge
  overrides it (`strokeWidth={2}` on `CheckmarkBadge02Icon`).
- Use the semantic name that matches the intent, not the closest glyph:
  `FavouriteIcon` (heart), `Comment01Icon` (comments), `Bookmark01Icon`,
  `Link04Icon` (copy link), `Share08Icon` (share — opens the share dialog),
  `SentIcon` (publish), `PencilEdit02Icon` (create),
  `Cancel01Icon` (close/x), `Loading03Icon` (`animate-spin` for pending).
- Toasts (`components/ui/sonner.tsx`) use `CheckmarkCircle02Icon`,
  `InformationCircleIcon`, `Alert02Icon`, `OctagonXIcon`, `Loading03Icon`.

## Colour tokens

Never hard-code colours. Use the semantic tokens in `src/index.css`:
`background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`,
`accent`, `destructive`, `border`, `input`, `ring`, `like`, `tag`.

The `.dark` block mirrors the `:root` block. If you add a token, add it to
both. `--like` is the heart accent: `oklch(0.58 0.22 25)` light,
`oklch(0.70 0.19 25)` dark. `--tag` is the hashtag accent:
`oklch(0.52 0.16 255)` light, `oklch(0.74 0.12 255)` dark. `--verified-check`
is the tick inside the verified seal, `oklch(1 0 0)` white in both themes.
Those are the only colours in the product.

## Verified badge

The badge (`components/verified-badge.tsx`) is the `CheckmarkBadge02Icon`
Hugeicons seal: the silhouette path is filled `--tag` blue and keeps its 1.5
stroke so the wavy points stay round, and the tick path is drawn again on top in
`--verified-check` white (`strokeWidth={2.5}`) so it reads as a cut-out. Sizes are
explicit props, not classes: `size="md"` → `size-4` next to a profile name
(default), `size="sm"` → `size-3.5` in lists/search/comments/notifications,
labelled `حساب موثّق` for screen readers. It renders beside the display name on
the profile header, post cards, comments, follower/following lists, search
results, notifications, and the sidebar account row (`components/layout/user-menu.tsx`)
plus its account-menu header. Verified accounts live in
`frontend/src/lib/verified.ts` (currently `amin` and `ali`); add a username
there to verify that account.

The platform founder (`amin`) also renders the Pootd icon
(`/pootd_icon_black.png`, `dark:invert` for dark mode) as a **rounded tile on
the left (end) side of the seal**, at the same size as the seal: the image is
clipped by `overflow-hidden rounded-[30%]` inside a `border border-border/70`
box, so it reads as a thin rounded-square app tile rather than a bare glyph
(the radius scales with the badge size). The row is `inline-flex … gap-1`
(auto width — never squeeze it to a single badge's width) and carries
`dir="rtl"` so the tile stays on the seal's left even inside a `dir="auto"`
Latin name. Hovering the founder's badge shows the same Radix tooltip reading
**«مؤسس بوتد»**; every other account keeps **«هالحساب موثّق»**. Do not add a
`title` attribute back: it would double up with the tooltip. Keep the tooltip
monochrome (`bg-foreground text-background`), `text-xs`, and never the `--like`
red.

## Profile header (approved)

`components/profile/profile-header.tsx` is **flat** (no card, no border, no
background) and follows the reference profile screenshot:

- A saved cover renders first as `h-28 w-full rounded-2xl border` ( `sm:h-36`),
  click-to-zoom through the shared `ImagePreview`.
- Header row: avatar `size-16 sm:size-20` at the start edge, the identity column
  next to it (`flex-1`: display name `text-lg sm:text-xl font-semibold
  tracking-tight` with the verified seal, `@username` under it in
  `text-sm text-muted-foreground`), then the actions row at the end edge.
- Actions (DOM order start → end, so the primary pill is leftmost in RTL):
  «المزيد عني» / «المزيد عن العضو» outline pill (only when the member has
  expertise), a muted ⋯ `DropdownMenu` (مشاركة الملف via `navigator.share` with
  a copy fallback, نسخ الرابط), then the primary «تعديل» link or the
  `FollowButton`. There is no separate «مشاركة» button any more.
- Below: bio (`text-sm leading-7 text-foreground/85`, `dir="auto"`), then one
  meta row (`text-sm text-muted-foreground`, wraps): followers «N متابع» ·
  following «N يتابع» (clickable `StatButton`s for signed-in members, plain
  spans for guests) · city (`Location01Icon`) · «انضم في …»
  (`Calendar01Icon`) · website (`BriefcaseBusinessIcon`). The social icons are
  **not** part of that row: they sit on their own line under it, end-aligned
  (`mt-1.5 flex items-center justify-end gap-0.5`, see «Social accounts»).
- The five-tile posts/likes/comments block is gone from the header; the tab
  strip still carries those counts.
- City is `profiles.city` (`text not null default ''`, ≤ 40 chars after
  trimming), edited in settings as «المدينة» right after the bio (placeholder
  «جدة», `autoComplete="address-level2"`, `dir="auto"`), normalised by
  `normalizeCity` / `MAX_CITY_LENGTH` in `lib/validation.ts`, and added by
  `0021_profile_city.sql`. It only renders when non-empty.

## Social accounts

A profile can carry up to three social accounts, rendered **icon-only** on their
own line under the header's meta row (`components/profile/profile-header.tsx`),
aligned to the end edge the same way the meta row ends:
`size-8` plain hit areas (no border) with a Radix tooltip naming the platform
and an `aria-label`, `target="_blank"` + `rel="noreferrer noopener"`. Never
render the account URL or a text link for these.

- Platforms: X, GitHub, LinkedIn, Instagram, Telegram, YouTube — config and URL
  rules live in `lib/social.ts` (`SOCIAL_PLATFORMS`), icons are Hugeicons.
- Settings (`pages/settings.tsx`) edits them inside the profile form: up to
  three rows (leading platform icon, platform select, URL input, remove
  button), an "إضافة حساب" button disabled at 3 and an `n/3` counter. Changing
  a row's platform clears its URL.
- `https` only, each URL must be on the platform's own domain (lookalikes
  rejected), one entry per platform, three at most — enforced in the frontend
  and mirrored in the database.
- Column: `profiles.social_links` jsonb (`[]` default) with
  `valid_social_links(jsonb)` and `profiles_social_links_check` from
  `0018_social_links.sql`, which also copies an existing `profiles.github`
  into the list once. `profiles.github` stays for history but is no longer
  shown or edited anywhere in the UI.

## Profile expertise (approved)

A profile can record skills, the tools it works with, and certifications or
achievements. They are **not** a permanent card: the profile header's actions
row carries a «المزيد عني» pill for the owner («المزيد عن العضو» on someone
else's profile, shortened to «المزيد» below `sm` so the three pills stay on one
row at 390px), rendered only when at least one list has an entry. It opens
`components/profile/expertise-dialog.tsx`, a fixed header + scrollable body +
fixed footer sheet (the share dialog shell, `sm:max-w-md`), with a ghost
«إغلاق» and — for the owner — a `Settings01Icon` «تعديل» link to `/settings`.
Nothing renders between `ProfileHeader` and the tab track any more, so an
empty profile is unchanged.

- Three groups inside the sheet (`ExpertiseDetails` in
  `profile-expertise.tsx`), each with a muted icon heading (`text-xs font-medium
  text-muted-foreground`, icon `size-3.5`): «المهارات ومجالات الخبرة»
  (`SecurityCheckIcon`), «الأدوات» (`CommandLineIcon`) and «الشهادات
  والإنجازات» (`Award01Icon`).
- Skills and tools are chips (`rounded-full border border-border
  bg-secondary/40 px-3 py-1 text-sm leading-6`, `dir="auto"`); never pill rows,
  never a comma-joined paragraph.
- A certification row is a `size-8 rounded-full bg-secondary` award icon, the
  title (`text-sm font-medium`), then `issuer · year` in
  `text-xs text-muted-foreground`. A saved link wraps the title in an
  `https` anchor (`target="_blank"`, `rel="noreferrer noopener"`) with a
  trailing `Link04Icon`.
- Settings edits all three inside the existing profile form, in a
  «الخبرة والشهادات» block after the social accounts: two chip editors
  (`LabelListEditor`) with `n/12` counters and a row editor
  (`CertificationsEditor`) with an `n/6` counter and «إضافة شهادة».
  Enter, `,` or `،` adds a chip; Backspace on an empty field removes the last
  one; a chip's `Cancel01Icon` removes it. Each certificate row has title,
  optional issuer, optional four-digit year (digits only) and optional link.
- Limits, mirrored by `0020_profile_expertise.sql`: `skills` and `tools` are
  `text[]` with at most 12 labels of 30 characters, no case-insensitive
  duplicates; `certifications` is `jsonb` with at most 6 entries, a required
  title of 1–60 characters, issuer ≤ 60, year 1970–2100 or empty, and an
  `https` link ≤ 2048. Empty certificate rows are ignored instead of blocking
  the form.
- Rules and parsers live in `lib/expertise.ts` (+ `expertise.test.ts`).
  `parseSkills` / `parseTools` / `parseCertifications` drop junk and return
  `[]` for a missing column, so the profile keeps rendering before the
  migration has been run.
- The three columns are not part of `search_text` yet; searching skills or
  tools would need another generated column.

## Activity dashboard (approved)

`pages/activity.tsx` at `/activity` is the member's own dashboard: personal
statistics, the newest posts from the people they follow, and their own latest
contributions. It is signed-in only (`RequireAuth`) and reached from the
«نشاطي» item in the header nav and the mobile bottom bar (and from the account
menu as «لوحة النشاط»).

- Page header: «لوحة النشاط» (`font-heading text-2xl font-bold
  tracking-tight`), subtitle «إحصائياتك، وآخر مساهماتك، ومنشورات من تتابعهم.»,
  and «عضو منذ …» (`formatJoined`) on the end edge.
- Three sections, each with a `text-sm font-semibold` heading and its content
  in one `Card` (page-level cards keep the feed's `rounded-2xl`).
- «إحصائياتك» is a single `Card` used as `grid grid-cols-2 gap-px bg-border
  sm:grid-cols-4`: four hairline tiles (`bg-card px-4 py-3`), label
  `text-[11px] text-muted-foreground`, value `text-xl font-semibold
  tabular-nums`. Values come from `get_profile_stats` (posts / likes received /
  comments) and the trigger-maintained `profiles.followers_count` — never
  derived from a fetched list. Missing stats show a `Skeleton`, not a zero.
- «من متابعاتك» lists the newest three posts of `useFollowingFeed`, with the
  member's own posts and every muted author removed (`useMutedIds`), each row an
  avatar, name + verified badge, `@username · time` and a two-line excerpt.
  Empty: «لم تتابع أحدًا بعد.» + «استكشف الأعضاء» pill when
  `followingCount === 0`, otherwise «ما فيه منشورات من متابعاتك بعد.».
- «مساهماتك» lists the newest three of the member's own posts with a
  three-line excerpt, the time, and the row `like_count` / `comment_count`
  (heart and comment icons, `tabular-nums`), plus «صورة» when the post has an
  image. Empty: «ما نشرت شي بعد.» + «اكتب منشورًا» to `/#compose`; the heading
  links «كل منشوراتك» to `/u/:username`.
- Rows are whole-row links to `/p/:id` (the same pattern as notifications),
  `hover:bg-secondary/40`, with a `ChevronLeftIcon` on the end edge. No action
  buttons live here.
- No new tables or migration: every number already exists on a row or in a
  SQL aggregate.

## Share dialog (approved)

`components/post/share-dialog.tsx` — a post's last action-row button opens it;

- Layout is a fixed three-row column: `DialogHeader` (shrink-0, `px-4 pb-3 pe-12 pt-4`),
  a scrollable body (`min-h-0 flex-1 overflow-y-auto space-y-3 px-4 pb-4`) and a fixed
  `DialogFooter` (`shrink-0 flex-row justify-end gap-2 border-t px-4 py-3`). The dialog
  itself is `flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0` with
  `rounded-xl`, so it always stays inside the viewport at any height and only the middle
  section scrolls on very short screens (below ~360px tall). Footer corners are
  `rounded-b-xl` to match the shell.
- Quote preview card (author + 2-line excerpt, `rounded-xl border bg-secondary/25 p-2.5`,
  name `text-[11px]`, excerpt `text-[12.5px] leading-5`).
- Three monochrome platform buttons in a 3-column grid (one row): X, Telegram, Reddit;
  `size-9` circles and `text-[11px]` labels so the row fits a 288px dialog. Each opens its
  web-intent URL (X `intent/post`, `t.me/share`, Reddit submit). WhatsApp, LinkedIn and
  email were removed from the dialog as requested.
- Copy-link row (ltr URL + icon-only copy button `aria-label="نسخ رابط المنشور"` that flips
  to the check icon) — the only copy entry for posts, already inside this dialog (the
  standalone copy action was removed).
- Native share sheet via `navigator.share` when supported; the footer is a ghost `إغلاق`
  plus a compact primary `مشاركة` button (not the long "مشاركة عبر التطبيقات" label, which
  overflowed narrow phones). Same primitives and design tokens as the report dialog.

Shared text (`lib/share.ts`): `«excerpt» — author (@user) على Pootd`; excerpt
default 160 chars, word-boundary cut with `…`; title 100 chars for Reddit/email.

## Infinite scroll (approved)

`components/post/post-list.tsx` + `hooks/use-infinite-scroll.ts` — long threads
load the next page from an `IntersectionObserver` sentinel (`rootMargin 600px`),
not from the button. The observer is rebuilt after every settled page because an
intersection is only reported when it changes, and it is detached while a request
is in flight so a failure cannot retry itself. The "حمّل المزيد" pill stays as
the fallback when the browser has no `IntersectionObserver`, a page request
failed (`loadError={…isFetchNextPageError}`), or fewer than five posts are
visible. The loading line uses `role="status"`. Notifications use the same hook.

## Notifications (approved)

`pages/notifications.tsx` is a four-tab list: **الكل / الإشارات / المتابعات /
الإعجابات** — full-width segmented track, same pills as the feed tabs. `الكل` is
the default so `comment` notifications still have a home; الإشارات covers
`mention` + `reply`, المتابعات `follow`, الإعجابات `like`. Filters live in
`lib/notifications.ts` (`matchesFilter`), the URL is not involved.

Likes on the same post collapse into one row: `groupNotifications` keeps the
newest position and the row shows up to three stacked avatars (`-ms-2`,
`ring-2 ring-card`) plus a `+N` bubble, the Arabic plural (`likesSummary`:
شخصان / N أشخاص / N شخصًا) and one unread dot for the whole group. Opening a
group marks every like in it read in one request (`markNotificationsRead`);
single rows still mark themselves. Muted actors never reach the page or the
unread badge — the queries filter `actor_id` server-side.

## Direct messages (approved)

`/messages` is the inbox and `/messages/:id` is one thread, both `RequireAuth` +
`PrivatePage` (noindex). They render in the normal content column — a
single-column chat, not a two-pane layout, so the three-column shell is intact.

- Inbox (`pages/messages.tsx`): title «الرسائل», subtitle «محادثاتك الخاصة مع
  أعضاء المجتمع.» and a compact primary «محادثة جديدة» pill. Threads are one
  `Card` with `divide-y` rows: peer avatar, name + verified badge, `timeAgo`,
  and a `messagePreview` line (`أنت:` prefix on your own last message), with a
  monochrome unread count pill on the end edge. Empty state «ما فيه محادثات بعد».
- Thread (`pages/conversation.tsx`): header with back arrow (RTL → right), peer
  avatar/name/@username linking to the profile. It is sticky on every breakpoint
  (`sticky top-16 … lg:top-0`, `bg-background/85 backdrop-blur-xl`) so the peer
  stays visible while the thread scrolls under the mobile app header. Messages
  are document-flow bubbles, not an inner scroll box: incoming `bg-secondary`,
  outgoing `bg-primary text-primary-foreground`, both `rounded-2xl`,
  `text-[15px] leading-8`, `whitespace-pre-wrap break-words dir="auto"`; day
  separators use `messageDayLabel` (اليوم / أمس / date) and the last bubble of a
  run carries `formatMessageTime`. `mergeMessagePages` flips the newest-first
  pages and drops boundary duplicates; «عرض الرسائل الأقدم» loads older messages.
  The thread column is `flex flex-col justify-end`, so a short thread sits on the
  composer instead of floating at the top, and the end-of-thread anchor carries
  `scroll-mb-[calc(4.625rem+env(safe-area-inset-bottom))] lg:scroll-mb-0` (the
  measured 74px mobile bar) so the auto-scroll stops with the newest bubble
  clear of the composer.
- Composer: `Textarea` in a `rounded-2xl border bg-card` field, Enter sends,
  Shift+Enter newline, `size-10 rounded-full` primary `SentIcon` button, the
  `0/4000` counter, and a sticky footer above the mobile bar
  (`bottom-[calc(4.625rem+env(safe-area-inset-bottom))]`, `lg:bottom-0`). Sending
  clears the draft and scrolls to the bottom once the refreshed page contains
  the new bubble (`scrollToBottom` ref consumed by the `messages.length`
  effect); opening the thread also scrolls to the bottom and marks it read.
- `NewConversationDialog` searches from two characters (`searchProfiles`,
  debounced 300ms) and otherwise lists `useTopProfiles(8)`; self and muted
  members are filtered. Choosing a member calls `start_conversation` and opens
  the thread.
- Entry points: the sidebar الرسائل row, the mobile-header `MessageBell`
  envelope, the account menu, and «إرسال رسالة» in someone else's profile ⋯
  menu (never on your own profile).
- Data lives in `backend/supabase/migrations/0022_messages.sql`:
  `conversations` (canonical `user_a < user_b` pair, per-side last-read
  timestamps, `last_message_at`) and `messages` (1–4000 chars, 60 per 5
  minutes). RPCs: `start_conversation`, `get_conversations`,
  `get_conversation`, `get_unread_message_count`,
  `mark_conversation_read`. Writes go through RLS; the RPCs are granted to
  `authenticated` only.
- Notifications: every message upserts one `message` notification per
  (recipient, actor, conversation) — the row is bumped and reset to unread
  instead of stacking. It appears under الكل (no new tab), reads «أرسل لك
  رسالة» and links to `/messages/:conversation_id`; `mark_conversation_read`
  clears it. The bell/sidebar unread count includes messages.
- **Email notifications** (`0023_message_emails.sql` + `backend/src/message-emails.js`):
  a message inserted through RLS can't ping the Express service, so a database
  trigger queues one candidate per message in `message_email_queue`, and the
  backend drains that queue every `MESSAGE_EMAIL_POLL_SECONDS` (20s):
  - it waits for the conversation to be quiet for `MESSAGE_EMAIL_DELAY_SECONDS`
    (60s), then sends **one** email per (conversation, recipient) covering every
    unread message of the burst — newest three quoted, the rest counted; a burst
    of ten messages is one email, not ten;
  - after a send, that conversation stays silent for
    `MESSAGE_EMAIL_COOLDOWN_MINUTES` (30); a later burst updates the in-app
    notification only;
  - nothing is sent when the recipient already read those messages, muted the
    sender, or has no address; a failed send is retried up to three times;
  - state lives in Postgres (`message_email_queue`, `message_email_sends` — RLS
    on, no policies), so a redeploy neither re-sends nor forgets; the Resend
    idempotency key is the newest message id, so overlapping instances deliver
    one copy;
  - template `messageEmail` in `backend/src/email-templates.js` (subject uses the
    Arabic plural: «رسالة جديدة» / «رسالتان جديدتان» / «N رسائل جديدة» /
    «N رسالة جديدة»), link `${APP_ORIGIN}/messages/:conversation_id`;
  - guarded by `MESSAGE_EMAILS` (default on) and reported by `GET /health` as
    `messageEmails`. Without the migration the service boots normally and logs
    one line telling the operator to run it.
- Realtime: `conversations` + `messages` are in `supabase_realtime`; the global
  `useRealtimeSync` subscription invalidates the `['messages']` prefix, and the
  visibility/resync path includes it. The unread count also refetches every
  60s as a fallback.
- `lib/messages.ts` holds the API and pure helpers (`messagePreview`,
  `messageDayLabel`, `formatMessageTime`, `groupMessagesByDay`,
  `mergeMessagePages`) with `messages.test.ts`.

## Mutes (approved)

A mute is private and one-way: the muter stops seeing the muted member's posts
in the feed, tag pages, Explore and Search, their comments-free surfaces, and
their notifications; the muted member is not told and can still follow/read the
muter. Not a block — real blocking would need RLS changes on `posts`/`comments`.

- Table/RLS: `backend/supabase/migrations/0019_mutes.sql` (`mutes(muter_id,
  muted_id)`, every policy scoped to `auth.uid() = muter_id`, `anon` revoked).
  The owner runs it in the Supabase SQL editor.
- Entry point: the `⋯` menu on someone else's post → "كتم @user", with a sonner
  toast whose **تراجع** action unmutes. Settings gains **الحسابات المكتومة**
  (`components/profile/muted-accounts.tsx`) listing the muted profiles with an
  "إلغاء الكتم" pill.
- Filtering: `PostList` drops muted authors client-side (`excludeMuted`, default
  true; profile tabs pass `excludeMuted={false}` so a profile still shows its own
  content). `TopUsers`, Explore member results and the activity dashboard's
  «من متابعاتك» list filter the same ids. Notifications and the unread count
  filter server-side with `.not('actor_id', 'in', …)`.
- Data lives in `lib/api.ts` (`getMutedIds`, `getMutedProfiles`, `muteProfile`,
  `unmuteProfile`) with `useMutedIds` / `useMutedProfiles` and
  `useMuteProfile` / `useUnmuteProfile`; a mute invalidates feed, search,
  notifications, top profiles and the saved/liked lists.

## @mention autocomplete (approved)

`lib/mentions.ts` mirrors the renderer rule — `@` after a non-word boundary and
only `[A-Za-z0-9_]{0,24}`, so `name@example.com` never opens the list. The
composer and the comment form use `hooks/use-mention-autocomplete.ts`:

- Typing `@` (or `@am`) shows up to six profiles from `searchProfiles` (min
  length 1) in an **inline** listbox (`components/post/mention-suggestions.tsx`)
  under the textarea — not a portal, so the composer card never clips it.
- ↑/↓ move, Enter/Tab insert, Escape dismisses; the chosen `@username` replaces
  the fragment and the caret lands after it (one space added only when needed).
  Clicking an option keeps the textarea focused (`onMouseDown` preventDefault).
- The textarea carries `role="combobox"` + `aria-autocomplete="list"` /
  `aria-expanded` / `aria-controls` / `aria-activedescendant`; the list is
  `role="listbox"` with `role="option"` rows.

## Onboarding (approved)

`components/onboarding/follow-step.tsx`, mounted once in `AppShell`. It opens
only for a signed-in profile with `following_count === 0` that has not dismissed
it before (`localStorage` key `pootd-onboarding:<userId>`) and only when at
least one candidate exists, so existing members are never interrupted.
Candidates are `useTopProfiles` (self and muted members removed), each row is the
same compact avatar/name/count layout as TopUsers with `FollowButton`
(`onFollowed` callback feeds the local progress). Goal `min(3, candidates)`:
the footer shows `n من goal متابعين`, the primary "ابدأ التصفّح" enables at the
goal, and "لاحقًا" closes it (either way the flag is stored). The dialog is the
usual `max-h-[calc(100dvh-2rem)]` flex column with only the list scrolling.

## PWA (approved)

Installable, offline shell, no new dependency:

- `public/manifest.webmanifest` — Arabic name/description, `dir: rtl`,
  standalone, `start_url`/`scope` `/`, near-black theme, `pwa-192`/`pwa-512` any
  plus `pwa-maskable-512` maskable icons (all generated from
  `pootd_icon_black.png`).
- `public/sw.js` — `VERSION` placeholder stamped by the `pootd-sw-version` Vite
  plugin in `vite.config.ts` (`closeBundle` rewrites `dist/sw.js`), so each
  deploy gets new `pootd-*` caches and old ones are deleted on activate.
  Navigations are network-first with `/index.html` as the offline fallback;
  hashed `/assets/*` are precached from the cached `index.html` during install
  (then cache-first), so the offline shell boots with its JS/CSS; same-origin
  images/manifest are stale-while-revalidate; Supabase REST/storage requests are
  never touched.
- `src/main.tsx` registers `/sw.js` on `load` **only** in a production build
  (`import.meta.env.PROD`), so dev/HMR is unaffected.
- `index.html` carries `rel="manifest"`, `apple-touch-icon` at 180, the
  apple-mobile-web-app metas and **two** `theme-color` metas (light `#ffffff`,
  dark `#0d0d0d`) selected by `prefers-color-scheme`.

## Discoverability / SEO (approved)

The app is a client-rendered SPA, so almost everything a crawler or a link
preview needs has to be written per URL. Three pieces do that; they must agree.

1. **Per-route metadata in the SPA** — `src/lib/meta.ts` is the single source of
   truth (`SITE_TITLE`, `SITE_DESCRIPTION`, `DEFAULT_OG_IMAGE =
   /og-default.png`, `excerpt`, `absoluteUrl`, `siteUrl`, `applyPageMeta`,
   `postJsonLd` / `profileJsonLd` / `tagJsonLd`). Pages call
   `usePageMeta(meta)` (`src/hooks/use-page-meta.ts`), which serialises the
   values and applies them in one effect, replacing rather than stacking tags:
   `<title>`, `description`, `robots`, `link[rel=canonical]`, `og:*`
   (type/site_name/title/description/url/image/locale/`article:published_time`),
   `twitter:*` and one `<script data-pootd="json-ld">` block. Passing `null`
   while a post/profile is still loading intentionally leaves the server-rendered
   head alone.
   - Titles: home `SITE_TITLE`, `/explore` «استكشف — بوتد» (a live query becomes
     ««term» — البحث في بوتد»), `/tags/:tag` «#tag — بوتد», post and profile
     «الاسم (@username) — بوتد», then the not-found variants. Every title ends
     with «— بوتد».
   - Descriptions are `excerpt(...)` cuts (160 characters, word boundary, `…`).
   - Post pages emit `DiscussionForumPosting` with author URL, dates, image and
     like/comment `InteractionCounter`s; profiles emit `Person`; tags emit
     `CollectionPage`.
   - **Private surfaces are `noindex, nofollow`**: the `PrivatePage` wrapper in
     `App.tsx` covers notifications, activity, settings, the 404 catch-all and
     every auth screen (`/login`, `/signup`, `/verify`, `/reset`,
     `/reset/password`). `/explore?q=` is `noindex` too — search result pages
     must not be indexed. Missing posts/profiles are `noindex`.
2. **Server-rendered head for the three public templates** — `api/og.js`
   (Vercel function) answers `vercel.json`'s rewrites for `/p/:id`,
   `/u/:username` and `/tags/:tag` *before* the filesystem handler: it loads
   `index.html`, strips the shell's title/description/robots/og/twitter/canonical
   tags, and injects the row's own. It mirrors `src/lib/meta.ts` (same title
   shapes, same `excerpt` rule, same JSON-LD) — **change both together**. A
   deleted post or unknown member gets a real `404` (with the site card); a
   Supabase outage serves the untouched shell with `no-store` instead of a false
   404. Responses are cached `s-maxage=300, stale-while-revalidate=600`.
3. **Build-time artifacts** — the `pootd-seo` plugin in `vite.config.ts` writes
   `dist/robots.txt` and `dist/sitemap.xml` in `closeBundle`, and makes the
   shell's relative `og:image`/`twitter:image` absolute in `transformIndexHtml`.
   - `robots.txt` allows everything, disallows the private paths above, and adds
     `Sitemap: <origin>/sitemap.xml` when an origin is known.
   - `sitemap.xml` is built from live Supabase rows: `/` and `/explore`, the
     newest 1000 posts (with `lastmod` = `created_at`), up to 300 tags parsed
     from those posts, and the top 500 profiles by `followers_count`. A failed
     or missing Supabase degrades to the two static routes and logs a warning —
     a sitemap is never worth failing a deploy over.
   - The canonical origin comes from `PUBLIC_SITE_URL`, then `VITE_SITE_URL`,
     then `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL`. **Without one,
     no sitemap is written and robots has no `Sitemap:` line**, so set
     `PUBLIC_SITE_URL=https://pootd.app` in the Vercel project (production) and
     keep the same value in the local `frontend/.env`.
   - No per-row HTML is prerendered at build time: the rewrites already answer
     those URLs at runtime, so a build-time copy would be dead weight.
- `public/og-default.png` is the 1200×630 site card (near-black, dot grid, the
  pixel wordmark inverted to white, tagline «مجتمع الأمن السيبراني العربي»);
  `index.html` declares its `og:image:width/height/alt`. Post and profile
  previews override it with the post image or the avatar.
- Do not add a canonical or `og:url` to `index.html`: non-prerendered routes
  such as `/explore` share that shell and must not claim to be the homepage.

## Radii

- Cards: `rounded-2xl` (18px) — composer, post cards, dialogs.
- Interactive pills: `rounded-full` — nav items, tabs track and trigger,
  like/bookmark/copy buttons, publish button, create button.
- Nothing has a chat bubble radius; do not mix `rounded-md`/`rounded-lg` into
  pill-shaped controls.

## RTL rules

- `dir="rtl"` on `<html>`; `dir="auto"` on user-generated text (content, names,
  bios); `dir="ltr"` on Latin-only strings (usernames, tags, emails, URLs).
- Use logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), never
  left/right.
- Chevron icons point the way the reader travels: `ChevronLeftIcon` for "more" in
  RTL.

## Logo

- Header wordmark: `public/pootd-wordmark.png` (thin pixel wordmark, rebuilt
  from `pootd_white-removebg.png`), displayed at `h-7`, `w-auto`, `dark:invert`.
- App icon: `public/pootd_icon_black.png` / `pootd_icon_white.png` (the owner
  supplied these); favicons are the optimised `icon-light.png` /
  `icon-dark.png` with `prefers-color-scheme` media queries.

## Transactional email (Resend)

All product email is sent by the Express service in `backend/` through Resend;
Supabase's own mailer is not used for signup, reset or welcome mail.

- Renderers live in `backend/src/email-templates.js` (`otpEmail`,
  `passwordResetEmail`, `welcomeEmail`, `messageEmail`) and return
  `{ subject, text, html }`.
  They are table-based with inline styles and the monochrome palette
  (`#f5f5f4` page, `#ffffff` card, `#171717` ink, one black pill button), never
  flexbox, CSS variables or a remote stylesheet.
- `backend/src/email.js` posts to `api.resend.com/emails` with an
  `Idempotency-Key` per message, `EMAIL_TIMEOUT_MS` (10s) and one retry on
  429/5xx/network errors; 4xx is never retried. Sends log
  `[pootd-mail] sent <kind> to <address> (<id>)`.
- Env: `RESEND_API_KEY`, `EMAIL_FROM` (must be on the verified domain),
  optional `EMAIL_REPLY_TO`, and `APP_ORIGIN` for links (`APP_ORIGINS[0]` when
  unset). `EMAIL_FROM` is validated at boot when a provider is configured.
- The reset mail carries a Supabase *recovery link* (`admin.generateLink`) sent
  through Resend, with `redirect_to = ${APP_ORIGIN}/reset/password`; that path
  must stay in Supabase's Redirect URLs. `POST /api/auth/password/reset`
  answers `{ ok: true }` for unknown and unconfirmed addresses.
- The welcome mail is fire-and-forget after `otp/verify` and can never fail the
  verification. With no provider in development, codes/links print to the
  console instead of sending.
- `EMAIL_FROM` must be a real address and never inherits `SMTP_USER`, which is
  the literal string `resend` for Resend SMTP; unset with Resend it falls back
  to `Pootd <no-reply@pootd.app>` and says so at boot. A broken mail
  configuration warns at boot (`[pootd-mail] NOT READY: …`) instead of killing
  the service; `GET /health` reports the transport, and `GET /api/mail/health`
  (`Authorization: Bearer <OTP_SECRET>`) returns the live provider verdict
  without sending or leaking the key.
- Behind a proxy (Railway) the service trusts `X-Forwarded-For` automatically
  (or with `TRUST_PROXY=true`), otherwise every caller shares one rate-limit
  bucket; it binds `0.0.0.0:$PORT`.
- A mistyped or bouncing signup address is not a dead end:
  `POST /api/auth/email/change` moves the pending (unconfirmed) account and
  re-sends the code. Signup returns a signed `emailChangeToken`
  (`backend/src/tokens.js`, 30 minutes) that the verify screen uses while it
  still holds it; after a reload the same screen asks for the password instead
  (`currentEmail` + `password`, proved through Supabase's
  `email_not_confirmed` answer in `backend/src/accounts.js`). A failed send
  restores the previous address, an owned address answers `EMAIL_TAKEN`, and a
  confirmed account is sent to settings. The UI is «البريد غلط؟ عدّله» on
  `components/auth/otp-verification.tsx`.

## Working rules

- Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` in
  `frontend/` before saying a change is done. For `backend/`, `node --check`
  each file in `src/`.
- Verify visually in a real browser (headless Chrome over CDP) before claiming
  a UI change works — screenshots at 1920×919 (desktop) and 390×844 (mobile),
  in both light and dark mode. Compare the desktop dark shot with
  `docs/reference/feed-1920-dark.png`.
- Arabic text must be checked as rendered. Reading Arabic through a PowerShell
  terminal shows `????` — that is the console, not the file.
- Database changes go in a new numbered migration under
  `backend/supabase/migrations/`; the owner runs them in the Supabase SQL
  editor, so always tell them which file to run.
- Counters live on the row: `posts.like_count` / `comment_count` and
  `profiles.followers_count` / `following_count` are trigger-maintained. Read
  them; never derive a count by fetching a list and measuring its length.
- Search compares the normalized `search_text` columns. `normalizeArabic` in
  `frontend/src/lib/validation.ts` mirrors `public.normalize_arabic` in
  `0013_arabic_search.sql` — change both together.
