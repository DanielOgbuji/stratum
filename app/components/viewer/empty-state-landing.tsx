import * as React from "react"
import { motion } from "motion/react"
import { DropZone } from "~/components/viewer/drop-zone"
import { Kbd, KbdGroup } from "~/components/ui/kbd"
import { Input } from "~/components/ui/input"
import { Field, FieldError, FieldDescription } from "~/components/ui/field"
import { Button } from "~/components/ui/button"
import { cn } from "~/lib/utils"
import { StratumWordmark } from "~/components/viewer/stratum-wordmark"
import { LinkSimpleIcon, ArrowRightIcon, InfoIcon } from "@phosphor-icons/react"

interface EmptyStateLandingProps {
  userName: string
  openDocument: (file: File) => void
}

export function EmptyStateLanding({ userName, openDocument }: Readonly<EmptyStateLandingProps>) {
  const [urlValue, setUrlValue] = React.useState("")
  const [urlError, setUrlError] = React.useState<string | null>(null)
  const [isUrlFocused, setIsUrlFocused] = React.useState(false)

  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-10">
      <div className="t-stagger flex flex-col items-center">
        <div className="h-5 self-start ml-16 -mb-1">
          <p className="t-stagger-line t-stagger-line--1 font-heading text-sm text-muted-foreground select-none italic font-medium">
            Hello {userName}, Welcome to
          </p>
        </div>
        <StratumWordmark className="t-stagger-line t-stagger-line--2" />
      </div>
      <motion.div
        className="w-full"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <DropZone onFileSelect={openDocument} className={isUrlFocused ? "opacity-40" : undefined} />
      </motion.div>
      <motion.div
        className="flex w-full flex-col items-center gap-4"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className="text-xs text-muted-foreground/30 select-none uppercase">or</span>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setUrlError(null)
            const trimmed = urlValue.trim()
            if (!trimmed) return
            try {
              const res = await fetch(trimmed)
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
              openDocument(new File([blob], name, { type: "application/pdf" }))
            } catch {
              setUrlError("Could not reach this URL")
            }
          }}
          style={{ width: isUrlFocused ? '100%' : '14rem', transition: 'width 200ms ease-out' }}
        >
          <Field data-invalid={!!urlError || undefined}>
            <div className="flex items-center gap-0">
              <div className="relative flex-1">
                <LinkSimpleIcon className={cn("pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-4 transition-colors", isUrlFocused ? "text-sidebar-primary" : "text-muted-foreground/30")} />
                <Input
                  type="url"
                  value={urlValue}
                  aria-invalid={!!urlError || undefined}
                  onChange={(e) => { setUrlValue(e.target.value); setUrlError(null) }}
                  onFocus={() => setIsUrlFocused(true)}
                  onBlur={() => setIsUrlFocused(false)}
                  placeholder="Paste a PDF link"
                  className="pl-8"
                />
              </div>
              <Button type="submit" variant="outline" size="icon" disabled={!urlValue.trim()} className="-ml-px border-l-0">
                <ArrowRightIcon />
              </Button>
            </div>
            <FieldDescription>e.g. https://example.com/document.pdf</FieldDescription>
            {urlError && <FieldError>{urlError}</FieldError>}
          </Field>
        </form>
      </motion.div>
      <motion.p
        className="text-xs flex items-center gap-1.5 italic text-muted-foreground/50"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <InfoIcon />
        <span>Click</span>
        <KbdGroup>
          <Kbd className="not-italic cursor-pointer">Ctrl</Kbd>
          <span className="text-muted-foreground not-italic">+</span>
          <Kbd className="not-italic cursor-pointer">O</Kbd>
        </KbdGroup>
        <span> to open a file</span>
      </motion.p>
    </div>
  )
}
