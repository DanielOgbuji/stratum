import * as React from "react"
import {
  Dialog,
  DialogContent,
} from "~/components/ui/dialog"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { Button } from "~/components/ui/button"
import { Separator } from "~/components/ui/separator"
import { FileTextIcon, FolderOpenIcon, XIcon } from "@phosphor-icons/react"

export interface LargeFileModalProps {
  isOpen: boolean
  documentId: string
  documentName: string
  expectedSize: number
  onClose: () => void
  onFileSelect: (file: File, handle?: FileSystemFileHandle) => void
}

export function LargeFileModal({
  isOpen,
  documentId,
  documentName,
  expectedSize,
  onClose,
  onFileSelect,
}: LargeFileModalProps) {
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  const handleOpenChange = React.useCallback(
    (open: boolean) => {
      if (!open) {
        setErrorMsg(null)
        onClose()
      }
    },
    [onClose]
  )

  const processFile = React.useCallback(
    (file: File, handle?: FileSystemFileHandle) => {
      if (file.name !== documentName) {
        setErrorMsg(`Filename mismatch. Expected "${documentName}" but got "${file.name}".`)
        return
      }

      const sizeDiff = Math.abs(file.size - expectedSize)
      if (sizeDiff > 1024 * 1024) {
        setErrorMsg(`File size mismatch. The selected file doesn't seem to match the original.`)
        return
      }

      setErrorMsg(null)
      onFileSelect(file, handle)
      onClose()
    },
    [documentName, expectedSize, onFileSelect, onClose]
  )

  const triggerSelect = React.useCallback(async () => {
    if ("showOpenFilePicker" in window) {
      try {
        const [handle] = await window.showOpenFilePicker({
          id: `stratum-${documentId}`,
          types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }],
        })
        const file = await handle.getFile()
        processFile(file, handle)
        return
      } catch {
        // user cancelled or API unavailable — fall through to input fallback
      }
    }
    inputRef.current?.click()
  }, [documentId, processFile])

  const handleFileChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return
      processFile(file)
    },
    [processFile]
  )

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md p-0 gap-0" showCloseButton={false}>
        <Card className="w-full max-w-md gap-0 overflow-hidden p-0 shadow-sm border-0">
          <CardHeader className="gap-3 px-6 pt-6 pb-5">
            <div className="flex flex-col gap-2">
              <CardTitle className="font-heading text-2xl leading-none tracking-tight">
                Locate Original File
              </CardTitle>
              <CardDescription className="text-pretty leading-relaxed">
                This document is too large to cache entirely. To restore your
                progress, please select the original file from your computer.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="px-6 pb-6">
            <div className="flex items-stretch border-[0.5px] border-border/40 bg-muted/30">
              <div className="flex w-12 shrink-0 items-center justify-center border-r-[0.5px] border-border/40 bg-muted/60 text-muted-foreground">
                <FileTextIcon className="size-5" aria-hidden="true" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-3 py-2.5">
                <p
                  className="truncate text-sm font-medium leading-tight text-foreground"
                  title={documentName}
                >
                  {documentName}
                </p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-mono uppercase tracking-wide">
                    PDF
                  </span>
                  <span aria-hidden="true" className="size-1 rounded-full bg-border" />
                  <span>{(expectedSize / (1024 * 1024)).toFixed(1)} MB</span>
                </div>
              </div>
            </div>

            {errorMsg && (
              <p className="mt-4 text-sm text-destructive">{errorMsg}</p>
            )}

            <input
              ref={inputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={handleFileChange}
            />
          </CardContent>

          <Separator className="bg-border/30" />

          <CardFooter className="justify-end gap-2 bg-muted/20 px-6 py-4">
            <Button variant="ghost" onClick={onClose} className="rounded-none gap-2">
              <XIcon className="size-4" aria-hidden="true" />
              Cancel
            </Button>
            <Button onClick={triggerSelect} className="rounded-none gap-2">
              <FolderOpenIcon className="size-4" aria-hidden="true" />
              Select File
            </Button>
          </CardFooter>
        </Card>
      </DialogContent>
    </Dialog>
  )
}