import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "~/components/ui/dialog"
import { Button } from "~/components/ui/button"
import { Badge } from "~/components/ui/badge"
import { Input } from "~/components/ui/input"
import { Field, FieldLabel } from "~/components/ui/field"
import { Separator } from "~/components/ui/separator"
import { StorageLimitConfig } from "./storage-limit-config"
import { getUsageRatio, setLimitMb } from "~/lib/opfs"

interface LibrarySettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userName: string
  onUserNameChange: (name: string) => void
  onSaved?: () => void
}

export function LibrarySettingsModal({
  open,
  onOpenChange,
  userName,
  onUserNameChange,
  onSaved,
}: LibrarySettingsModalProps) {
  const [usageInfo, setUsageInfo] = React.useState({ used: 0, limit: 1, ratio: 0 })
  const [pendingLimitMb, setPendingLimitMb] = React.useState(5120)
  const [nameValue, setNameValue] = React.useState(userName)

  /* eslint-disable react-hooks/set-state-in-effect -- resets form fields and fetches async usage data on open; not derived state */
  React.useEffect(() => {
    if (!open) return
    setNameValue(userName)
    void getUsageRatio().then((info) => {
      setUsageInfo(info)
      setPendingLimitMb(info.limit > 0 ? info.limit / (1024 * 1024) : 5120)
    })
  }, [open, userName])
  /* eslint-enable react-hooks/set-state-in-effect */

  const hasChanges = nameValue.trim() !== userName || pendingLimitMb !== (usageInfo.limit > 0 ? usageInfo.limit / (1024 * 1024) : 5120)

  const handleSave = React.useCallback(async () => {
    const trimmed = nameValue.trim()
    if (trimmed && trimmed !== userName) {
      onUserNameChange(trimmed)
    }
    await setLimitMb(pendingLimitMb)
    const info = await getUsageRatio()
    setUsageInfo(info)
    onSaved?.()
    onOpenChange(false)
  }, [nameValue, userName, onUserNameChange, pendingLimitMb, onSaved, onOpenChange])

  let usageStrokeClass = "stroke-foreground"
  if (usageInfo.ratio >= 1) {
    usageStrokeClass = "stroke-destructive"
  } else if (usageInfo.ratio > 0.8) {
    usageStrokeClass = "stroke-orange-500"
  }

  const usedGb = (usageInfo.used / 1024 / 1024 / 1024).toFixed(1)
  const limitGb = (usageInfo.limit / 1024 / 1024 / 1024).toFixed(1)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Library Settings</DialogTitle>
          <DialogDescription>
            Manage your library preferences
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-6">

          <Separator />

          {/* Profile */}
          <div className="flex flex-col gap-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Profile
            </span>
            <Field>
              <FieldLabel htmlFor="settings-username">
                Your name
                <Badge variant="outline" className="ml-auto p-0 border-none">
                  <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                    <span className="text-sidebar-primary">{nameValue.length}</span>
                    /15
                  </span>
                </Badge>
              </FieldLabel>
              <div className="flex items-center gap-4">
                <Input
                  id="settings-username"
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  placeholder="Enter your name"
                  maxLength={15}
                  className="flex-1"
                />
              </div>

            </Field>
          </div>

          <Separator />

          {/* Storage */}
          <div className="flex flex-col gap-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Storage
            </span>

            <div className="flex items-center gap-3">
              <svg viewBox="0 0 36 36" className="size-8 -rotate-90">
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeOpacity="0.15"
                />
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeDasharray={`${Math.min(usageInfo.ratio, 1) * 100}, 100`}
                  className={usageStrokeClass}
                />
              </svg>
              <div className="flex flex-col">
                <span className="font-mono text-sm font-semibold">
                  {usedGb} GB <span className="text-muted-foreground/50 font-normal">/ {limitGb} GB</span>
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {Math.round(Math.min(usageInfo.ratio, 1) * 100)}% used
                </span>
              </div>
            </div>

            <StorageLimitConfig
              valueMb={pendingLimitMb}
              onChange={setPendingLimitMb}
            />
          </div>

          <div className="flex flex-col gap-4 justify-end">
            <Separator />
            <Button onClick={handleSave} disabled={!hasChanges} className="rounded-none gap-1.5">
              Save Changes
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
