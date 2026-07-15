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
import { SettingsSection } from "~/components/viewer/settings-controls"

export function ViewerStyleSection({ options, onChange }: Readonly<SettingsTabProps>) {
  return (
    <SettingsSection title="Viewer style">
      <Field>
        <FieldLabel htmlFor="viewerType">Viewer type</FieldLabel>
        <Select
          value={options.viewerType}
          onValueChange={(val) => onChange({ viewerType: val })}
        >
          <SelectTrigger id="viewerType">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="flipbook">3D flipbook</SelectItem>
              <SelectItem value="reader">2D reader</SelectItem>
              <SelectItem value="slider">Slider view</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor="controlsPosition">Controls position</FieldLabel>
        <Select
          value={options.controlsPosition}
          onValueChange={(val) => onChange({ controlsPosition: val })}
        >
          <SelectTrigger id="controlsPosition">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="top">Top</SelectItem>
              <SelectItem value="bottom">Bottom</SelectItem>
              <SelectItem value="hidden">Hidden (floating button)</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </SettingsSection>
  )
}
