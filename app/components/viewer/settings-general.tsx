import type { ViewerOptions } from "~/hooks/use-stratum-viewer"
import { Separator } from "~/components/ui/separator"
import { ViewerStyleSection } from "~/components/viewer/settings/viewer-style-section"
import { CanvasBackdropSection } from "~/components/viewer/settings/canvas-backdrop-section"
import { InterfaceSection } from "~/components/viewer/settings/interface-section"
import { CanvasPaddingSection } from "~/components/viewer/settings/canvas-padding-section"
import { AnnotationsSoundSection } from "~/components/viewer/settings/annotations-sound-section"

export interface SettingsTabProps {
  options: ViewerOptions
  onChange: (options: Partial<ViewerOptions>) => void
}

export function SettingsGeneral({ options, onChange }: Readonly<SettingsTabProps>) {
  return (
    <div className="flex flex-col gap-6">
      <ViewerStyleSection options={options} onChange={onChange} />
      <Separator />
      <CanvasBackdropSection options={options} onChange={onChange} />
      <Separator />
      <InterfaceSection options={options} onChange={onChange} />
      <Separator />
      <CanvasPaddingSection options={options} onChange={onChange} />
      <Separator />
      <AnnotationsSoundSection options={options} onChange={onChange} />
    </div>
  )
}
