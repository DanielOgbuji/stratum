import { Button } from "~/components/ui/button"
import { FileArrowDownIcon } from "@phosphor-icons/react"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { usePdfDropZone } from "~/hooks/viewer/use-pdf-drop-zone"
import { cn } from "~/lib/utils"

interface DropZoneProps {
  onFileSelect: (file: File) => void
}

export function DropZone({ onFileSelect }: DropZoneProps) {
  const {
    fileInputRef,
    isDragActive,
    handleDrag,
    handleDrop,
    handleFileInput,
    openFilePicker,
  } = usePdfDropZone({ onFileSelect })

  return (
    <Card
      className={cn(
        "w-full max-w-sm transition-colors",
        isDragActive && "border-primary"
      )}
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
    >
      <input
        type="file"
        title="dropzone"
        ref={fileInputRef}
        onChange={handleFileInput}
        accept="application/pdf"
        className="hidden"
      />

      <CardHeader>
        <CardTitle className="font-heading text-base font-normal">
          Open a document
        </CardTitle>
        <CardDescription>
          Drag a PDF here or select one from your files to view it in 3D.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <div
          className={cn(
            "flex items-center justify-center border border-dashed border-border py-10 transition-colors",
            isDragActive && "border-primary bg-primary/5"
          )}
        >
          <FileArrowDownIcon className="size-8 text-muted-foreground" />
        </div>
      </CardContent>

      <CardFooter>
        <Button className="w-full" onClick={openFilePicker}>
          Select File
        </Button>
      </CardFooter>
    </Card>
  )
}
