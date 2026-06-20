import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "~/components/ui/dialog"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Field, FieldLabel } from "~/components/ui/field"
import { Separator } from "~/components/ui/separator"
import { CheckIcon } from "@phosphor-icons/react"
import { StorageLimitConfig } from "./storage-limit-config"
import { getUsageRatio, setLimitMb } from "~/lib/opfs"

interface LibrarySettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userName: string
  onUserNameChange: (name: string) => void
}

export function LibrarySettingsModal({
  open,
  onOpenChange,
  userName,
  onUserNameChange,
}: LibrarySettingsModalProps) {
  const [usageInfo, setUsageInfo] = React.useState({ used: 0, limit: 1, ratio: 0 })
  const [pendingLimitMb, setPendingLimitMb] = React.useState(5120)
  const [nameValue, setNameValue] = React.useState(userName)
  const [nameSaved, setNameSaved] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setNameValue(userName)
    setNameSaved(false)
    getUsageRatio().then((info) => {
      setUsageInfo(info)
      setPendingLimitMb(info.limit > 0 ? info.limit / (1024 * 1024) : 5120)
    })
  }, [open, userName])

  const handleSaveLimit = React.useCallback(async () => {
    await setLimitMb(pendingLimitMb)
    const info = await getUsageRatio()
    setUsageInfo(info)
  }, [pendingLimitMb])

  const handleSaveName = React.useCallback(() => {
    const trimmed = nameValue.trim()
    if (trimmed && trimmed !== userName) {
      onUserNameChange(trimmed)
    }
    setNameSaved(true)
  }, [nameValue, userName, onUserNameChange])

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
              <FieldLabel htmlFor="settings-username">Your name</FieldLabel>
              <div className="flex items-center gap-2">
                <Input
                  id="settings-username"
                  value={nameValue}
                  onChange={(e) => { setNameValue(e.target.value); setNameSaved(false) }}
                  onBlur={handleSaveName}
                  onKeyDown={(e) => { if (e.key === "Enter") handleSaveName() }}
                  placeholder="Enter your name"
                  maxLength={10}
                  className="flex-1"
                />
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">{nameValue.length}/10</span>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleSaveName}
                  title="Save name"
                >
                  <CheckIcon className="size-4" />
                </Button>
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
                  className={
                    usageInfo.ratio >= 1
                      ? "stroke-destructive"
                      : usageInfo.ratio > 0.8
                        ? "stroke-orange-500"
                        : "stroke-foreground"
                  }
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

            <div className="flex justify-end">
              <Button onClick={handleSaveLimit} className="rounded-none gap-1.5">
                <CheckIcon className="size-4" />
                Save Limit
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
