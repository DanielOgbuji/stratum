import { BookOpenIcon } from "@phosphor-icons/react"
import type { SettingsTabProps } from "./settings-general"
import { Separator } from "~/components/ui/separator"
import { Physics3DSection } from "./settings/physics-3d-section"
import { AnatomySpineSection } from "./settings/anatomy-spine-section"
import { LayoutDurationSection } from "./settings/layout-duration-section"

export function SettingsFlipbook({ options, onChange }: Readonly<SettingsTabProps>) {
  if (options.viewerType !== "flipbook") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(65vh-3rem)] gap-3 text-center">
        <BookOpenIcon className="size-10 text-muted-foreground/40" />
        <p className="text-sm font-medium text-muted-foreground">
          Flipbook settings
        </p>
        <p className="text-xs text-muted-foreground/60 max-w-[18rem]">
          Switch the viewer type to 3D flipbook to configure physics, anatomy, and layout settings.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Physics3DSection options={options} onChange={onChange} />

      <Separator />

      <AnatomySpineSection options={options} onChange={onChange} />

      <Separator />

      <LayoutDurationSection options={options} onChange={onChange} />
    </div>
  )
}
