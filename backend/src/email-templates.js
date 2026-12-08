/**
 * Pootd transactional email templates.
 *
 * Email clients are not browsers: no flexbox, no CSS variables, no external
 * stylesheet. Everything is inline and table-based, and the palette is the
 * product's monochrome one (page #f5f5f4, card #ffffff, ink #171717) with the
 * accent reserved for nothing here. Every template returns `{ subject, text,
 * html }` so the sender can hand the same message to Resend or SMTP.
 */

const COLORS = {
  page: '#f5f5f4',
  card: '#ffffff',
  border: '#e5e5e5',
  ink: '#171717',
  strong: '#111111',
  muted: '#525252',
  faint: '#737373',
  ghost: '#a3a3a3',
  code: '#f5f5f4',
}

const FONT_STACK = "'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif"
const MONO_STACK = "Consolas,'Courier New',monospace"

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function year() {
  return new Date().getFullYear()
}

/**
 * The shared shell: page background, the wordmark, one card and the footer.
 * `preheader` is the hidden line inboxes show next to the subject.
 */
function layout({ preheader, body }) {
  return `<!doctype html>
<html dir="rtl" lang="ar">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
  </head>
  <body style="margin:0;padding:0;background:${COLORS.page};font-family:${FONT_STACK};color:${COLORS.ink}">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${COLORS.page};padding:32px 16px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:${COLORS.card};border:1px solid ${COLORS.border};border-radius:18px;padding:32px">
            <tr>
              <td>
                <div style="font-size:22px;font-weight:700;letter-spacing:-0.02em">بوتد</div>
${body}
              </td>
            </tr>
          </table>
          <p style="margin:20px 0 0;font-size:12px;color:${COLORS.ghost}">© ${year()} بوتد — مجتمع الأمن السيبراني العربي</p>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

function greeting(name) {
  const value = typeof name === 'string' ? name.trim() : ''
  const safe = value ? `<span dir="auto">${escapeHtml(value)}</span>` : ''
  return `<p style="margin:24px 0 8px;font-size:16px;line-height:1.9">أهلًا${safe ? ` ${safe}` : ''}،</p>`
}

function paragraph(text, { faint = false, first = false } = {}) {
  const margin = first ? '0' : '0 0 8px'
  const color = faint ? COLORS.faint : COLORS.muted
  return `<p style="margin:${margin};font-size:${faint ? 14 : 15}px;line-height:1.9;color:${color}">${text}</p>`
}

function button({ href, label }) {
  const safeHref = escapeHtml(href)
  const safeLabel = escapeHtml(label)
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0">
                <tr>
                  <td style="border-radius:999px;background:${COLORS.strong}">
                    <a href="${safeHref}" target="_blank" rel="noreferrer noopener" style="display:inline-block;padding:13px 26px;border-radius:999px;background:${COLORS.strong};color:#ffffff;font-family:${FONT_STACK};font-size:15px;font-weight:600;line-height:1.4;text-decoration:none">${safeLabel}</a>
                  </td>
                </tr>
              </table>`
}

function linkBlock(href, label) {
  return `<p style="margin:0 0 6px;font-size:13px;line-height:1.9;color:${COLORS.faint}">${escapeHtml(label)}</p>
                <div dir="ltr" style="margin:0 0 16px;padding:12px 14px;border-radius:12px;background:${COLORS.code};font-family:${MONO_STACK};font-size:12px;line-height:1.7;color:${COLORS.faint};word-break:break-all;overflow-wrap:anywhere">${escapeHtml(href)}</div>`
}

function codeBlock(code) {
  return `<div dir="ltr" style="margin:24px 0;padding:16px;border-radius:14px;background:${COLORS.code};text-align:center;font-family:${MONO_STACK};font-size:34px;font-weight:700;letter-spacing:10px;color:${COLORS.strong}">${escapeHtml(code)}</div>`
}

function otpEmail({ code, expiresMinutes }) {
  const subject = 'رمز التحقق من بوتد'
  const text = [
    'رمز التحقق من بوتد',
    '',
    `الرمز: ${code}`,
    `الرمز صالح لمدة ${expiresMinutes} دقائق.`,
    'لا تشارك هذا الرمز مع أي أحد.',
    '',
    'إذا ما طلبت هذا الرمز، تجاهل هذه الرسالة.',
  ].join('\n')

  const html = layout({
    preheader: `رمز التحقق ${code} — صالح لمدة ${expiresMinutes} دقائق.`,
    body: `${greeting()}
                ${paragraph('استخدم الرمز التالي لتأكيد بريدك الإلكتروني:', { first: true })}
                ${codeBlock(code)}
                ${paragraph(`الرمز صالح لمدة ${expiresMinutes} دقائق. لا تشاركه مع أي أحد.`)}
                ${paragraph('إذا ما طلبت هذا الرمز، تجاهل هذه الرسالة.', { faint: true })}`,
  })

  return { subject, text, html }
}

function passwordResetEmail({ url }) {
  const subject = 'إعادة تعيين كلمة المرور في بوتد'
  const text = [
    'إعادة تعيين كلمة المرور في بوتد',
    '',
    'وصلنا طلب لإعادة تعيين كلمة المرور لحسابك في بوتد.',
    'افتح الرابط التالي وحدد كلمة مرور جديدة:',
    url,
    '',
    'الرابط صالح لمدة محدودة ولمرة واحدة. إذا انتهى، اطلب رابطًا جديدًا.',
    'إذا ما طلبت إعادة التعيين، تجاهل هذه الرسالة — كلمة مرورك ما تغيّرت.',
  ].join('\n')

  const html = layout({
    preheader: 'رابط إعادة تعيين كلمة المرور — صالح لمدة محدودة.',
    body: `${greeting()}
                ${paragraph('وصلنا طلب لإعادة تعيين كلمة المرور لحسابك في بوتد. اضغط الزر تحت وحدد كلمة مرور جديدة.', { first: true })}
                ${button({ href: url, label: 'تعيين كلمة مرور جديدة' })}
                ${linkBlock(url, 'إذا ما فتح الزر، انسخ هذا الرابط في المتصفح:')}
                ${paragraph('الرابط صالح لمدة محدودة ولمرة واحدة. إذا انتهى، اطلب رابطًا جديدًا من صفحة «نسيت كلمة المرور».')}
                ${paragraph('إذا ما طلبت إعادة التعيين، تجاهل هذه الرسالة — كلمة مرورك ما تغيّرت.', { faint: true })}`,
  })

  return { subject, text, html }
}

/** A one-line cut of user text for a subject line or a preheader. */
function excerpt(value, max = 160) {
  const flat = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()

  if (flat.length <= max) return flat

  const cut = flat.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  const clipped = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut
  return `${clipped.trimEnd()}…`
}

/**
 * Arabic counts: 1 (singular), 2 (dual), 3–10 (plural) and 11+ (singular
 * again). `forms` carries the four wordings.
 */
function arabicCount(total, forms) {
  if (total === 1) return forms.one
  if (total === 2) return forms.two
  if (total <= 10) return `${total} ${forms.few}`
  return `${total} ${forms.many}`
}

function messageCountLabel(total) {
  return arabicCount(total, {
    one: 'رسالة جديدة',
    two: 'رسالتان جديدتان',
    few: 'رسائل جديدة',
    many: 'رسالة جديدة',
  })
}

function otherMessagesLabel(total) {
  const label = arabicCount(total, {
    one: 'رسالة أخرى في المحادثة',
    two: 'رسالتان أخريان في المحادثة',
    few: 'رسائل أخرى في المحادثة',
    many: 'رسالة أخرى في المحادثة',
  })

  return `${label}.`
}

/**
 * One email for a whole burst of direct messages. The worker sends it once the
 * conversation has gone quiet, so `total` can be more than the `messages`
 * quoted here (the newest three) — the rest are summed up in one line.
 */
function messageEmail({
  recipientName,
  senderName,
  senderUsername,
  messages,
  total,
  url,
}) {
  const name =
    typeof recipientName === 'string'
      ? recipientName.replace(/\s+/g, ' ').trim()
      : ''
  const sender =
    typeof senderName === 'string' ? senderName.replace(/\s+/g, ' ').trim() : ''
  const handle =
    typeof senderUsername === 'string' ? senderUsername.trim() : ''
  const label = sender || (handle ? `@${handle}` : 'عضو في بوتد')
  const count = Math.max(1, Number(total) || (Array.isArray(messages) ? messages.length : 1))
  const quoted = Array.isArray(messages) ? messages.slice(0, 3) : []
  const hidden = Math.max(0, count - quoted.length)
  const subject = `${messageCountLabel(count)} من ${label} على بوتد`
  const intro = `وصلتك ${messageCountLabel(count)} من ${label}${handle ? ` (@${handle})` : ''}:`

  const textLines = [
    `أهلًا${name ? ` ${name}` : ''}،`,
    '',
    intro,
    '',
    ...quoted.map((message) => `«${excerpt(message?.content, 200)}»`),
    ...(hidden > 0 ? [otherMessagesLabel(hidden)] : []),
    '',
    `افتح المحادثة: ${url}`,
    '',
    'نجمع الرسائل المتتابعة في إشعار واحد، وما نرسل أكثر من إشعار واحد كل فترة.',
    'لا ترد على هذا البريد — افتح المحادثة في بوتد للرد.',
  ]

  const quoteBlock = (content) => `<div dir="auto" style="margin:0 0 8px;padding:10px 12px;border-radius:12px;background:${COLORS.code};font-size:14px;line-height:1.9;color:${COLORS.ink};white-space:pre-wrap;word-break:break-word">${escapeHtml(content)}</div>`

  const html = layout({
    preheader: excerpt(quoted[0]?.content, 120) || intro,
    body: `${greeting(name)}
                ${paragraph(escapeHtml(intro), { first: true })}
                ${quoted.map((message) => quoteBlock(excerpt(message?.content, 200))).join('\n                ')}
                ${hidden > 0 ? paragraph(otherMessagesLabel(hidden), { faint: true }) : ''}
                ${button({ href: url, label: 'فتح المحادثة' })}
                ${paragraph('نجمع الرسائل المتتابعة في إشعار واحد، وما نرسل أكثر من إشعار واحد كل فترة.', { faint: true })}
                ${paragraph('لا ترد على هذا البريد — افتح المحادثة في بوتد للرد.', { faint: true })}`,
  })

  return { subject, text: textLines.join('\n'), html }
}

function welcomeEmail({ displayName, username, url }) {
  const subject = 'أهلًا بك في بوتد'
  const name = typeof displayName === 'string' ? displayName.trim() : ''
  const handle = typeof username === 'string' ? username.trim() : ''
  const text = [
    `أهلًا${name ? ` ${name}` : ''}،`,
    '',
    'تم تأكيد بريدك الإلكتروني، وحسابك جاهز.',
    handle ? `اسم المستخدم: @${handle}` : '',
    '',
    'تقدر تنشر أول منشور، تتابع الأعضاء، وتستكشف الوسوم الرائجة.',
    url,
    '',
    'إذا ما أنشأت هذا الحساب، تجاهل هذه الرسالة.',
  ]
    .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
    .join('\n')

  const html = layout({
    preheader: 'تم تأكيد بريدك الإلكتروني — حسابك جاهز.',
    body: `${greeting(name)}
                ${paragraph('تم تأكيد بريدك الإلكتروني، وحسابك جاهز.', { first: true })}
                ${handle ? paragraph(`اسم المستخدم: <span dir="ltr" style="font-weight:600;color:${COLORS.ink}">@${escapeHtml(handle)}</span>`) : ''}
                ${paragraph('تقدر تنشر أول منشور، تتابع الأعضاء، وتستكشف الوسوم الرائجة.')}
                ${button({ href: url, label: 'ابدأ التصفح' })}
                ${paragraph('إذا ما أنشأت هذا الحساب، تجاهل هذه الرسالة.', { faint: true })}`,
  })

  return { subject, text, html }
}

module.exports = {
  messageEmail,
  otpEmail,
  passwordResetEmail,
  welcomeEmail,
}
