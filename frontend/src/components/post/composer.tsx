import { useEffect, useRef, useState } from 'react'
import {
  Cancel01Icon,
  ImageAdd01Icon,
  Loading03Icon,
  SentIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ImagePreview } from '@/components/image-preview'
import { MentionSuggestions } from '@/components/post/mention-suggestions'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { UserAvatar } from '@/components/user-avatar'
import { useAuth } from '@/hooks/use-auth'
import { useMentionAutocomplete } from '@/hooks/use-mention-autocomplete'
import { useCreatePost } from '@/hooks/use-mutations'
import { compressPostImage, validatePostImage } from '@/lib/image'
import { extractTags } from '@/lib/validation'

const MAX_LENGTH = 4000

export function Composer({ autoFocus = false }: { autoFocus?: boolean }) {
  const { user, profile, loading } = useAuth()
  const createPost = useCreatePost()
  const [content, setContent] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [preparingImage, setPreparingImage] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mention = useMentionAutocomplete({
    value: content,
    onChange: setContent,
    textareaRef,
  })

  useEffect(() => {
    if (autoFocus && user && !loading) {
      textareaRef.current?.focus()
      textareaRef.current?.scrollIntoView({ block: 'center' })
    }
  }, [autoFocus, user, loading])

  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  if (loading) {
    return (
      <div className="bleed-x gutter-x border-b border-border/70 py-4">
        <div className="flex gap-3">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <Skeleton className="h-24 flex-1 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="bleed-x gutter-x border-b border-border/70 py-4">
        <div className="flex flex-col gap-3 rounded-2xl bg-secondary/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">انضم إلى النقاش</p>
            <p className="mt-1 text-sm text-muted-foreground">
              سجّل دخولك عشان تنشر وتتفاعل مع المجتمع.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button asChild size="sm" className="rounded-full">
              <Link to="/signup">إنشاء حساب</Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="rounded-full">
              <Link to="/login">تسجيل الدخول</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const canSubmit = content.trim().length > 0 && !createPost.isPending && !preparingImage

  function clearImage() {
    setImageFile(null)
    setPreviewUrl('')
    setPreviewOpen(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function chooseImage(file: File | undefined) {
    if (!file) return

    try {
      validatePostImage(file)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'تعذّر اختيار الصورة.')
      return
    }

    // Downscale and re-encode before upload; the original is kept if that fails.
    setPreparingImage(true)
    try {
      const optimized = await compressPostImage(file)
      setImageFile(optimized)
      setPreviewUrl(URL.createObjectURL(optimized))
    } catch {
      setImageFile(file)
      setPreviewUrl(URL.createObjectURL(file))
    } finally {
      setPreparingImage(false)
    }
  }

  function submit() {
    if (!canSubmit) return

    createPost.mutate(
      { content, tags: extractTags(content), file: imageFile },
      {
        onSuccess: () => {
          setContent('')
          clearImage()
          toast.success('تم النشر')
        },
        onError: (error) => toast.error(error.message),
      },
    )
  }

  return (
    <div className="bleed-x gutter-x border-b border-border/70 py-4">
      <form
        id="compose"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        className="scroll-mt-24"
      >
        <div className="flex items-start gap-3">
          <UserAvatar profile={profile} className="mt-1 size-10" />
          <div className="min-w-0 flex-1 rounded-2xl bg-secondary/40 px-3.5 pb-2 pt-1 ring-1 ring-border/60 transition-colors focus-within:bg-secondary/50 focus-within:ring-border">
            <Label htmlFor="composer-content" className="sr-only">
              محتوى المنشور
            </Label>
            <Textarea
              id="composer-content"
              ref={textareaRef}
              value={content}
              onChange={(event) => {
                setContent(event.target.value)
                mention.syncCaret()
              }}
              onSelect={mention.syncCaret}
              onClick={mention.syncCaret}
              onKeyUp={mention.syncCaret}
              onBlur={mention.dismiss}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault()
                  submit()
                  return
                }
                mention.handleKeyDown(event)
              }}
              {...mention.controlProps}
              placeholder="شارك اكتشافًا، أداة، أو سؤالًا…"
              maxLength={MAX_LENGTH}
              rows={2}
              dir="auto"
              className="min-h-16 resize-none border-0 bg-transparent p-0 px-1 pt-1.5 text-[15px] leading-7 shadow-none placeholder:text-muted-foreground/70 focus-visible:ring-0"
            />

            <MentionSuggestions
              open={mention.open}
              options={mention.options}
              activeIndex={mention.activeIndex}
              listboxId={mention.listboxId}
              onHover={mention.setActiveIndex}
              onSelect={mention.select}
            />

            {previewUrl ? (
              <div className="relative mt-2 overflow-hidden rounded-xl border border-border bg-background/60">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="block w-full cursor-zoom-in"
                  aria-label="عرض الصورة بحجم كامل"
                >
                  <img
                    src={previewUrl}
                    alt="معاينة الصورة المرفقة"
                    className="max-h-72 w-full object-contain"
                  />
                </button>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  onClick={clearImage}
                  disabled={createPost.isPending || preparingImage}
                  aria-label="إزالة الصورة"
                  className="absolute top-2 end-2 rounded-full bg-background/90 text-foreground hover:bg-background"
                >
                  <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
                </Button>
              </div>
            ) : null}

            <div className="mt-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="ps-1 tabular-nums">
                  {content.length}/{MAX_LENGTH}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    void chooseImage(event.target.files?.[0])
                    event.currentTarget.value = ''
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={createPost.isPending || preparingImage}
                  aria-label={preparingImage ? 'جارٍ تجهيز الصورة' : 'إضافة صورة'}
                  className="rounded-full text-muted-foreground hover:text-foreground"
                >
                  <HugeiconsIcon
                    icon={preparingImage ? Loading03Icon : ImageAdd01Icon}
                    className={preparingImage ? 'size-4 animate-spin' : 'size-4'}
                  />
                </Button>
              </div>
              <Button
                type="submit"
                size="sm"
                className="h-8 rounded-full px-4"
                disabled={!canSubmit}
              >
                {createPost.isPending ? (
                  <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
                ) : (
                  <HugeiconsIcon icon={SentIcon} />
                )}
                نشر
              </Button>
            </div>
          </div>
        </div>
      </form>

      {previewUrl ? (
        <ImagePreview
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          src={previewUrl}
          alt="الصورة المرفقة بالمنشور"
        />
      ) : null}
    </div>
  )
}
