import type { SettingsTabProps } from "./settings-general"
import { Field, FieldLabel } from "~/components/ui/field"
import { Switch } from "~/components/ui/switch"
import { Button } from "~/components/ui/button"
import { Separator } from "~/components/ui/separator"
import { ArrowsClockwise } from "@phosphor-icons/react"
import {
  SettingsSection,
  SettingsSliderField,
} from "~/components/viewer/settings-controls"

interface SettingsMockupProps extends SettingsTabProps {
  onForceRedraw: () => void
}

interface PageCurvatureGroupProps {
  label: string
  pageValue: { x: number; y: number }
  onAngleChange: (x: number) => void
  onCurveChange: (y: number) => void
}

function PageCurvatureGroup({
  label,
  pageValue,
  onAngleChange,
  onCurveChange,
}: PageCurvatureGroupProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="font-heading text-xs text-foreground">{label}</p>
      <SettingsSliderField
        label="Sheet angle"
        value={pageValue.x}
        unit="deg"
        min={0}
        max={180}
        step={1}
        onValueChange={onAngleChange}
      />
      <SettingsSliderField
        label="Curve angle"
        value={pageValue.y}
        unit="deg"
        min={0}
        max={180}
        step={1}
        onValueChange={onCurveChange}
      />
    </div>
  )
}

export function SettingsMockup({
  options,
  onChange,
  onForceRedraw,
}: SettingsMockupProps) {
  return (
    <div className="flex flex-col gap-6">
      <SettingsSection title="Mockup">
        <Field orientation="horizontal">
          <FieldLabel htmlFor="mockupMode">Mockup mode</FieldLabel>
          <Switch
            id="mockupMode"
            checked={options.mockupMode}
            onCheckedChange={(val) => onChange({ mockupMode: val })}
          />
        </Field>
      </SettingsSection>

      {options.mockupMode && (
        <>
          <Separator />

          <SettingsSection title="3D scene orientation">
            <SettingsSliderField
              label="Tilt up (X)"
              value={options.sceneR.y}
              unit="deg"
              min={-90}
              max={90}
              step={1}
              onValueChange={(y) =>
                onChange({ sceneR: { ...options.sceneR, y } })
              }
            />

            <SettingsSliderField
              label="Tilt left (Z)"
              value={options.sceneR.x}
              unit="deg"
              min={-90}
              max={90}
              step={1}
              onValueChange={(x) =>
                onChange({ sceneR: { ...options.sceneR, x } })
              }
            />

            <SettingsSliderField
              label="Camera zoom"
              value={options.cameraZ.y}
              unit="px"
              min={400}
              max={3500}
              step={10}
              onValueChange={(zY) =>
                onChange({ cameraZ: { ...options.cameraZ, y: zY } })
              }
            />
          </SettingsSection>

          <Separator />

          <SettingsSection title="Sheet curvature">
            <PageCurvatureGroup
              label="Page 1 (previous left)"
              pageValue={options.page1}
              onAngleChange={(x) =>
                onChange({ page1: { ...options.page1, x } })
              }
              onCurveChange={(y) =>
                onChange({ page1: { ...options.page1, y } })
              }
            />

            <PageCurvatureGroup
              label="Page 2 (active spread)"
              pageValue={options.page2}
              onAngleChange={(x) =>
                onChange({ page2: { ...options.page2, x } })
              }
              onCurveChange={(y) =>
                onChange({ page2: { ...options.page2, y } })
              }
            />

            <PageCurvatureGroup
              label="Page 3 (next right)"
              pageValue={options.page3}
              onAngleChange={(x) =>
                onChange({ page3: { ...options.page3, x } })
              }
              onCurveChange={(y) =>
                onChange({ page3: { ...options.page3, y } })
              }
            />
          </SettingsSection>

          <Separator />

          <Button variant="outline" className="w-full" onClick={onForceRedraw}>
            <ArrowsClockwise data-icon="inline-start" />
            Force redraw
          </Button>
        </>
      )}
    </div>
  )
}
