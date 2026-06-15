import * as React from "react"
import { TrashIcon, XIcon } from "@phosphor-icons/react"
import { Checkbox } from "~/components/ui/checkbox"
import { Button } from "~/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"

const SKIP_DELETE_KEY = "stratum-skip-delete-confirmation"

interface ConfirmDeleteDialogProps {
  children: React.ReactNode
  onConfirm: () => void
}

export function ConfirmDeleteDialog({
  children,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const [open, setOpen] = React.useState(false)
  const [skip, setSkip] = React.useState(false)

  const handleTrigger: React.MouseEventHandler = (e) => {
    e.stopPropagation()
    const skipDelete = localStorage.getItem(SKIP_DELETE_KEY) === "true"
    if (skipDelete) {
      onConfirm()
    } else {
      setOpen(true)
    }
  }

  const handleConfirm = () => {
    if (skip) {
      localStorage.setItem(SKIP_DELETE_KEY, "true")
    }
    setOpen(false)
    onConfirm()
  }

  return (
    <>
      {React.cloneElement(
        React.Children.only(children) as React.ReactElement<{ onClick?: React.MouseEventHandler }>,
        { onClick: handleTrigger }
      )}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete document?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this document and its progress from your library.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
            <Checkbox
              checked={skip}
              onCheckedChange={(checked) => setSkip(checked === true)}
            />
            Don't show again
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <XIcon className="size-3.5" />
              Cancel
            </AlertDialogCancel>
            <Button variant="destructive" onClick={handleConfirm}>
              <TrashIcon data-icon="inline-start" />
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
