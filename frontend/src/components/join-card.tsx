import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

/**
 * Guest call to action in the discovery rail: a compact, monochrome card that
 * invites visitors to join. The dot field and the corner wash are decorative
 * layers derived from the current foreground, so the card stays inside the
 * black/white/gray palette in both themes.
 */
export function JoinCard() {
  return (
    <section
      aria-labelledby="join-card-title"
      className="relative isolate shrink-0 overflow-hidden rounded-[22px] border border-border bg-card"
    >
      <div aria-hidden="true" className="join-dots pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="join-wash pointer-events-none absolute inset-0" />

      <div className="relative p-5">
        <h2
          id="join-card-title"
          className="text-[17px] font-bold leading-7 tracking-tight"
        >
          انضم إلى النقاش
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          أنشئ حسابك عشان تشارك، تتعلم، وتتابع أحدث نشاطات المجتمع.
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <Button asChild className="h-10 w-full rounded-full">
            <Link to="/signup">إنشاء حساب</Link>
          </Button>
          <Button asChild variant="outline" className="h-10 w-full rounded-full">
            <Link to="/login">تسجيل الدخول</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
