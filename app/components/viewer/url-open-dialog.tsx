import * as React from "react"
import { SpinnerIcon, LinkSimpleIcon, ArrowRightIcon } from "@phosphor-icons/react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { Field, FieldError, FieldDescription } from "~/components/ui/field"
import { Button } from "~/components/ui/button"
import { Progress } from "~/components/ui/progress"
import { cn } from "~/lib/utils"

interface UrlOpenDialogProps {
  onOpenUrl: (file: File) => void
}

export function UrlOpenDialog({ onOpenUrl }: Readonly<UrlOpenDialogProps>) {
  const [urlValue, setUrlValue] = React.useState("")
  const [urlError, setUrlError] = React.useState<string | null>(null)
  const [urlLoading, setUrlLoading] = React.useState(false)
  const [isUrlFocused, setIsUrlFocused] = React.useState(false)

  const handleUrlSubmit = React.useCallback(
    // eslint-disable-next-line sonarjs/deprecation -- FormEvent is the standard React form event type
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      setUrlError(null)
      const trimmed = urlValue.trim()
      if (!trimmed) return
      setUrlLoading(true)
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 30000)
      try {
        const res = await fetch(trimmed, { signal: controller.signal })
        if (!res.ok) {
          setUrlError("Server returned an error")
          return
        }
        const contentType = res.headers.get("content-type") ?? ""
        if (!contentType.includes("pdf") && !contentType.includes("application/octet-stream") && !contentType.includes("binary")) {
          setUrlError("URL does not point to a PDF")
          return
        }
        const blob = await res.blob()
        const name = trimmed.split("/").pop()?.split("?")[0] ?? "document.pdf"
        onOpenUrl(new File([blob], name, { type: "application/pdf" }))
        setUrlValue("")
      } catch {
        setUrlError("Could not reach this URL")
      } finally {
        clearTimeout(timeout)
        setUrlLoading(false)
      }
    },
    [urlValue, onOpenUrl]
  )

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary" size="icon">
          <LinkSimpleIcon />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Open from URL</DialogTitle>
          <DialogDescription>Paste a link to a PDF document to open it.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleUrlSubmit}>
          <Field data-invalid={!!urlError || undefined}>
            <div className="flex items-center gap-0">
              <div className="relative flex-1">
                <LinkSimpleIcon className={cn("pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 transition-colors", isUrlFocused ? "text-sidebar-primary" : "text-muted-foreground/30")} />
                <Input
                  type="url"
                  value={urlValue}
                  disabled={urlLoading}
                  aria-invalid={!!urlError || undefined}
                  onChange={(e) => { setUrlValue(e.target.value); setUrlError(null) }}
                  onFocus={() => setIsUrlFocused(true)}
                  onBlur={() => setIsUrlFocused(false)}
                  placeholder="Paste a PDF link"
                  className="pl-8"
                />
              </div>
              <Button type="submit" variant="outline" size="icon" disabled={!urlValue.trim() || urlLoading} className="-ml-px border-l-0">
                {urlLoading ? <SpinnerIcon className="animate-spin" /> : <ArrowRightIcon />}
              </Button>
            </div>
            {urlLoading ? (
              <Progress className="mt-2" />
            ) : (
              <FieldDescription>e.g. https://example.com/document.pdf</FieldDescription>
            )}
            {urlError && <FieldError>{urlError}</FieldError>}
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  )
}
