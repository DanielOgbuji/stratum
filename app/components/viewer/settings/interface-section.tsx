import type { SettingsTabProps } from "~/components/viewer/settings-general"
import { Field, FieldLabel } from "~/components/ui/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import {
  SettingsSection,
  SettingsSliderField,
  SliderNotches,
} from "~/components/viewer/settings-controls"

export function InterfaceSection({ options, onChange }: Readonly<SettingsTabProps>) {
  return (
    <SettingsSection title="Interface">
      <SettingsSliderField
        id="zoomRatio"
        label="Zoom ratio"
        value={options.zoomRatio}
        valueLabel={`${options.zoomRatio.toFixed(1)}x`}
        min={1.1}
        max={3}
        step={0.1}
        onValueChange={(zoomRatio) => onChange({ zoomRatio })}
      />
      <SliderNotches count={20} className="-mt-2" />

      {options.viewerType === "reader" && (
        <Field>
          <FieldLabel htmlFor="pageScale">Page scaling</FieldLabel>
          <Select
            value={options.pageScale}
            onValueChange={(val) => onChange({ pageScale: val })}
          >
            <SelectTrigger id="pageScale">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="fit">Page fit</SelectItem>
                <SelectItem value="width">Width fit</SelectItem>
                <SelectItem value="auto">Auto fit</SelectItem>
                <SelectItem value="actual">Actual size</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      )}
    </SettingsSection>
  )
}
