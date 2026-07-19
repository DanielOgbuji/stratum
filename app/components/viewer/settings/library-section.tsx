import * as React from "react"
import { Badge } from "~/components/ui/badge"
import { Input } from "~/components/ui/input"
import { Field, FieldLabel } from "~/components/ui/field"
import { Separator } from "~/components/ui/separator"
import { SettingsSection } from "~/components/viewer/settings-controls"
import { StorageLimitConfig } from "~/components/viewer/storage-limit-config"
import { getUsageRatio, setLimitMb } from "~/lib/opfs"

interface LibrarySectionProps {
  userName: string
  onUserNameChange: (name: string) => void
  onStorageSaved?: () => void
}

export function LibrarySection({ userName, onUserNameChange, onStorageSaved }: Readonly<LibrarySectionProps>) {
  const [usageInfo, setUsageInfo] = React.useState({ used: 0, limit: 0, ratio: 0 })

  React.useEffect(() => {
    void getUsageRatio().then((info) => {
      setUsageInfo(info)
    })
  }, [])

  const usedGb = (usageInfo.used / 1024 / 1024 / 1024).toFixed(1)
  const limitGb = (usageInfo.limit / 1024 / 1024 / 1024).toFixed(1)

  let usageStrokeClass = "stroke-foreground"
  if (usageInfo.ratio >= 1) {
    usageStrokeClass = "stroke-destructive"
  } else if (usageInfo.ratio > 0.8) {
    usageStrokeClass = "stroke-orange-500"
  }

  const handleLimitChange = React.useCallback((mb: number) => {
    void setLimitMb(mb).then(() => {
      void getUsageRatio().then((info) => setUsageInfo(info))
      onStorageSaved?.()
    })
  }, [onStorageSaved])

  return (
    <div className="flex flex-col gap-6">
      <SettingsSection title="Profile">
        <Field>
          <FieldLabel htmlFor="settings-username">
            Your name
            <Badge variant="outline" className="ml-auto p-0 border-none">
              <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                <span className="text-sidebar-primary">{userName.length}</span>
                <span>/15</span>
              </span>
            </Badge>
          </FieldLabel>
          <Input
            id="settings-username"
            value={userName}
            onChange={(e) => {
              const trimmed = e.target.value.slice(0, 15)
              onUserNameChange(trimmed)
            }}
            placeholder="Enter your name"
            maxLength={15}
          />
        </Field>
      </SettingsSection>

      <Separator />

      <SettingsSection title="Storage">
        <div className="flex items-center gap-3 pb-1">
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
          valueMb={usageInfo.limit > 0 ? usageInfo.limit / (1024 * 1024) : 5120}
          onChange={handleLimitChange}
        />
      </SettingsSection>
    </div>
  )
}
