# Pootd backend

Pootd uses Supabase for Postgres, Auth, Row Level Security, and Storage, plus a
small Express service for email OTP verification. The OTP service is required
because Pootd uses **4-digit codes**, while Supabase Auth only supports 6–10
digit OTPs.

The frontend still talks directly to Supabase for reads and writes using the
public `anon` key. The OTP service uses the `service_role` key only on the
server.

## Manual setup

1. Create a project at [supabase.com](https://supabase.com). Pick the region
   closest to your audience.
2. Open **SQL Editor** and run the migrations in order:
   - `supabase/migrations/0001_init.sql`
   - `supabase/migrations/0002_email_otp.sql`
   - `supabase/migrations/0003_profile_cover.sql`
   - `supabase/migrations/0004_bookmarks.sql`
   - `supabase/migrations/0005_notifications.sql`
   - `supabase/migrations/0006_reports.sql`
   - `supabase/migrations/0007_rate_limits.sql`
   - `supabase/migrations/0008_realtime.sql`
   - `supabase/migrations/0009_post_edit_marker.sql`
   - `supabase/migrations/0010_follows.sql`
   - `supabase/migrations/0011_follows_notifications.sql`
   - `supabase/migrations/0012_follow_counts.sql`
   - `supabase/migrations/0013_arabic_search.sql`
   - `supabase/migrations/0014_abuse_limits.sql`
   - `supabase/migrations/0015_post_images.sql`
   - `supabase/migrations/0016_mentions_replies.sql`
   - `supabase/migrations/0017_suggested_profiles.sql`
   - `supabase/migrations/0018_social_links.sql`
   - `supabase/migrations/0019_mutes.sql`
   - `supabase/migrations/0020_profile_expertise.sql`
   - `supabase/migrations/0021_profile_city.sql`
   - `supabase/migrations/0022_messages.sql`
   - `supabase/migrations/0023_message_emails.sql`
3. Open **Authentication → Sign In / Providers → Email** and keep
   **Confirm email enabled**. The OTP service creates users as unconfirmed and
   confirms them only after a valid 4-digit code.
4. Open **Authentication → URL Configuration** and set:
   - **Site URL**: `http://localhost:5173`
   - **Redirect URLs**: `http://localhost:5173/**` (add your production URL later)
5. Open **Project Settings → API** and copy:
   - **Project URL**
   - **anon public** key (for the frontend)
   - **service_role** key (for the backend only)
6. Create `frontend/.env` from `frontend/.env.example` and fill in:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   VITE_API_URL=http://localhost:3000
   ```
7. Create `backend/.env` from `backend/.env.example` and fill in:
   ```env
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   OTP_SECRET=at-least-32-random-characters
   ```
8. Configure email delivery with Resend:
   - Create an API key at [resend.com/api-keys](https://resend.com/api-keys).
   - Add the sending domain (e.g. `pootd.app`) under **Domains** and publish the
     SPF/DKIM records Resend lists. Wait until it reads **Verified** — until
     then Resend only delivers to your own address (`onboarding@resend.dev`).
   - In `backend/.env` set:
     ```env
     RESEND_API_KEY=re_...
     EMAIL_FROM=Pootd <no-reply@pootd.app>
     EMAIL_REPLY_TO=support@pootd.app
     APP_ORIGIN=https://pootd.app
     ```
   - SMTP is still supported as a fallback: `SMTP_HOST`, `SMTP_PORT`,
     `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`.

   In development, if no email provider is configured, codes and links are
   printed to the backend console instead of being emailed.
9. Install and start the OTP service:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
10. Start the frontend:
    ```bash
    cd frontend
    npm install
    npm run dev
    ```

The `0001_init.sql` migration creates the public `avatars` storage bucket
(2 MB max, PNG/JPEG/WebP) with per-user upload policies. The
`0003_profile_cover.sql` migration adds the `cover_image_url` profile column and
the public `covers` storage bucket (5 MB max, PNG/JPEG/WebP) with the same
per-user upload policies. The `0004_bookmarks.sql` migration adds the
`bookmarks` table for saved posts, readable and writable only by its owner.
The `0005_notifications.sql` migration adds the notifications table and the
like/comment triggers that fill it. `0006_reports.sql` adds write-only reports
(one per member per item), and `0007_rate_limits.sql` enforces 5 posts and 20
comments per 10 minutes per user in the database. `0008_realtime.sql` adds
`posts`, `likes`, `comments` and `notifications` to the `supabase_realtime`
publication — without it the live like counters, comments and bell stay silent.
`0009_post_edit_marker.sql` swaps the posts `updated_at` trigger for one that
only fires when the content or tags change, and clears the timestamps that the
like/comment count updates had touched, so "معدّل" only appears after a real
edit. `0010_follows.sql` adds the `follows` social graph (follower to following,
with RLS-scoped writes and readable username lists) and puts it in the
`supabase_realtime` publication. `0011_follows_notifications.sql` adds the follow
notification type, the follow trigger and its removal on unfollow, and re-asserts
the `follows` publication membership (guarded, so it is safe on an existing
project that applied `0010` before that line existed). `0012_follow_counts.sql`
maintains follower/following counters on the profile row, `0013_arabic_search.sql`
adds normalized search columns and RPCs, and `0014_abuse_limits.sql` caps likes,
follows, bookmarks and reports. `0015_post_images.sql` adds `posts.image_url`
and the public `post-images` bucket (5 MB max, PNG/JPEG/WebP). `0016_mentions_replies.sql`
adds `comments.parent_id`, mention parsing, and the `mention`/`reply`
notification triggers. `0017_suggested_profiles.sql` adds the RPC behind the
Explore "who to follow" list, and `0023_message_emails.sql` adds the
`message_email_queue` / `message_email_sends` pair that powers direct-message
email notifications (see below).

If the API does not pick up the new `cover_image_url` column right away, run
`NOTIFY pgrst, 'reload schema';` in the SQL Editor.

## OTP API

The frontend calls these endpoints using `VITE_API_URL`:

- `POST /api/auth/signup` — validates the profile, creates an unconfirmed
  Supabase user, stores an OTP, and sends the code.
- `POST /api/auth/otp/resend` — sends a new code, subject to cooldown and rate
  limits.
- `POST /api/auth/otp/verify` — verifies the code, confirms the Supabase user,
  and returns the user ID. The welcome email is sent after the response, so a
  mail failure never blocks verification.
- `POST /api/auth/email/change` — corrects the address of a pending
  (unconfirmed) signup and sends a fresh code there; without it a mistyped or
  bouncing address would hold the username forever. Send
  `{ email, token }` with the signed `emailChangeToken` returned by signup, or
  — on a reloaded verify screen — `{ email, currentEmail, password }` (the
  password is only accepted while the account is unconfirmed). A wrong password
  and an unknown address answer the same `INVALID_CREDENTIALS`, an owned address
  answers `EMAIL_TAKEN`, a bad or stale token answers `INVALID_TOKEN`, and a
  mail failure restores the previous address.
- `POST /api/auth/password/reset` — generates a Supabase recovery link and mails
  it through Resend. Unknown addresses get the same `{ ok: true }` response, so
  the endpoint cannot be used to discover accounts.
- `DELETE /api/account` — deletes the signed-in account. Requires the Supabase
  access token as `Authorization: Bearer <token>`; the service role removes the
  auth user and the database cascades the profile, posts, comments, likes and
  bookmarks.
- `GET /health` — service health check; `mail` reports the transport in use
  (`resend`, `smtp` or `console`) and `messageEmails` reports whether the
  direct-message email worker is enabled.
- `GET /api/mail/health` — operator-only mail self-check. Send
  `Authorization: Bearer <OTP_SECRET>`; it asks the configured provider whether
  it would accept mail and returns `{ provider, from, fromDomain, ok, detail }`
  without sending anything or echoing the API key. Use it when signup answers
  `502 EMAIL_SEND_FAILED`.

OTP defaults:

- 4-digit code, HMAC-SHA256 hashed with `OTP_SECRET`
- 10-minute expiry
- 60-second resend cooldown
- 5 attempts per code and 20 total attempts per 15 minutes
- 5 sends per email per 15 minutes
- Per-IP rate limiting on auth endpoints

## Email (Resend)

Every transactional email is rendered in `src/email-templates.js` (Arabic, RTL,
inline styles, monochrome) and delivered by `src/email.js`:

| Mail | Sent when | Template |
| --- | --- | --- |
| «رمز التحقق من بوتد» | signup and «إعادة إرسال الرمز» | `otpEmail` |
| «أهلًا بك في بوتد» | right after a code is verified | `welcomeEmail` |
| «إعادة تعيين كلمة المرور في بوتد» | `POST /api/auth/password/reset` | `passwordResetEmail` |
| «رسالة جديدة من … على بوتد» | a direct message the recipient has not read | `messageEmail` |

- Delivery posts to `https://api.resend.com/emails` with an `Idempotency-Key`
  (one per message, reused by the retry), a timeout (`EMAIL_TIMEOUT_MS`,
  default 10s) and **one** retry on 429/5xx/network errors. A 4xx is never
  retried: it means the key, `EMAIL_FROM` or the domain is wrong.
- Success logs `[pootd-mail] sent <kind> to <address> (<resend-id>)` so the
  message can be found in the Resend dashboard; failures log the provider's
  message and surface as `502 EMAIL_SEND_FAILED` for the OTP and reset flows.
- The reset link is a Supabase recovery link (`auth.admin.generateLink`), so
  Supabase still owns the token and only the email is ours. Its `redirect_to`
  is the request origin (`https://pootd.app/reset/password` behind the CORS
  allow-list, falling back to `APP_ORIGIN`), which must be listed in
  Supabase's **Redirect URLs** (`https://pootd.app/**` covers it).
- Supabase's own mailer (email change, magic links) can go through Resend too:
  **Authentication → Emails → SMTP Settings**, host `smtp.resend.com`, port
  `465` (SSL), user `resend`, password = the API key. The OTP service does not
  need that; it calls the Resend API directly.

At boot the service prints one line with the mail verdict:

```text
[pootd-mail] ready: provider=resend from=Pootd <no-reply@pootd.app> ok=true domain=verified
```

If it reads `NOT READY`, the reason is on the same line. The same answer is
available at runtime from `GET /api/mail/health` (see above). `EMAIL_FROM` must
be a real address (`Pootd <no-reply@pootd.app>`); it never inherits `SMTP_USER`
when Resend is configured, because that value is the literal string `resend`.
When it is unset with Resend, the service sends as `Pootd <no-reply@pootd.app>`
and says so at boot, so a deploy that only carries `RESEND_API_KEY` still works.

A hard bounce is not a sending fault: Resend reports `last_event: "bounced"` and
the provider's own reason (e.g. Gmail's `550-5.1.1 The email account that you
tried to reach does not exist`). The address is unusable, so the verify screen
must be able to move the pending account to a working address — that is what
`POST /api/auth/email/change` is for. Deleting the unconfirmed auth user in
Supabase is the other way to free a username held by a dead address.

### Direct-message emails

A message is inserted by the browser straight into Supabase, so the service
cannot be told about it by the request that wrote it. Instead
`0023_message_emails.sql` adds a trigger that queues one candidate per message,
and `src/message-emails.js` drains the queue every
`MESSAGE_EMAIL_POLL_SECONDS` (default 20s):

- A candidate is only considered after the conversation has been quiet for
  `MESSAGE_EMAIL_DELAY_SECONDS` (default 60s), so a burst becomes **one** email
  listing the newest three messages — never one email per message.
- That email covers every unread message in the batch, then the conversation is
  silent for `MESSAGE_EMAIL_COOLDOWN_MINUTES` (default 30). A second burst
  inside the window updates the in-app notification only.
- Nothing is sent when the recipient already read those messages, muted the
  sender, or has no address on the auth user. Each batch is retried up to three
  times; the queue rows then stay unprocessed and out of the way.
- The state is in Postgres (`message_email_queue`, `message_email_sends`), so a
  redeploy does not re-send or forget anything, and the Resend
  `Idempotency-Key` is derived from the newest message id so two overlapping
  instances still deliver one copy.
- The link is `${APP_ORIGIN}/messages/<conversation id>`.
- `MESSAGE_EMAILS=false` turns the worker off (useful in tests); `GET /health`
  reports the flag as `messageEmails`.
- Both queue tables have RLS enabled with no policies and no grants, so only
  `service_role` can touch them. Run `0023_message_emails.sql` **before**
  deploying the worker; until it exists the service boots normally and logs one
  line telling you to run it.

### Deploying (Railway)

- Run the service from the `backend/` directory; `node src/server.js` binds
  `0.0.0.0:$PORT`.
- `TRUST_PROXY=true` (or any Railway runtime variable) is needed so the auth
  rate limiter sees the caller's IP from `X-Forwarded-For` instead of the
  proxy's — otherwise 30 auth requests per 10 minutes are shared by the whole
  platform. The service enables it automatically on Railway.
- A mail misconfiguration never stops the API: the service boots, `/health`
  answers, and only sends fail (with the reason in the log).

## Security model

- RLS is enabled on every public table.
- Users can only write their own posts, comments, likes, and profile.
- Post authors can delete comments on their own posts; comment authors can
  delete their own comments.
- Counters (`like_count`, `comment_count`), `author_id`, timestamps, and IDs are
  not writable through the public API — column grants + SECURITY DEFINER
  triggers maintain them.
- Profile emails are never stored in `public.profiles`; the public API cannot
  read `auth.users`.
- The `email_otps` table is not accessible to `anon` or `authenticated`; only
  `service_role` can read or write it.
- OTP verification and email-to-user lookup use `service_role`-only database
  functions.
- The `anon` key is safe to ship in a browser build. Never ship the
  `service_role` key or `OTP_SECRET`.

## Optional: Supabase CLI

If you prefer migrations over the dashboard:

```bash
npm i -g supabase
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```
