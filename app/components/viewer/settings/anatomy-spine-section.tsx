import type { SettingsTabProps } from "../settings-general"
import { Field, FieldLabel } from "~/components/ui/field"
import { Switch } from "~/components/ui/switch"
import { ColorPicker } from "~/components/ui/color-picker"
import { SettingsSection } from "~/components/viewer/settings-controls"

export function AnatomySpineSection({ options, onChange }: Readonly<SettingsTabProps>) {
  return (
    <SettingsSection title="Anatomy and spine">
      <Field orientation="horizontal">
        <FieldLabel htmlFor="hasSpiral">Spiral ring spine</FieldLabel>
        <Switch
          id="hasSpiral"
          checked={options.hasSpiral}
          onCheckedChange={(val) => onChange({ hasSpiral: val })}
        />
      </Field>

      {options.hasSpiral && (
        <Field>
          <FieldLabel htmlFor="spiralColor">Spiral color</FieldLabel>
          <ColorPicker
            id="spiralColor"
            value={options.spiralColor}
            onChange={(val) => onChange({ spiralColor: val })}
          />
        </Field>
      )}

      <Field orientation="horizontal">
        <FieldLabel htmlFor="calendarMode">
          Top ring binding (calendar)
        </FieldLabel>
        <Switch
          id="calendarMode"
          checked={options.calendarMode}
          onCheckedChange={(val) => onChange({ calendarMode: val })}
        />
      </Field>
    </SettingsSection>
  )
}
