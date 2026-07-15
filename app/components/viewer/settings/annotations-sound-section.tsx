import type { SettingsTabProps } from "~/components/viewer/settings-general"
import { Field, FieldLabel } from "~/components/ui/field"
import { Switch } from "~/components/ui/switch"
import { SettingsSection } from "~/components/viewer/settings-controls"

export function AnnotationsSoundSection({ options, onChange }: Readonly<SettingsTabProps>) {
  return (
    <>
      <SettingsSection title="Annotations">
        <Field orientation="horizontal">
          <FieldLabel htmlFor="enableAnnotation">
            Show PDF annotations
          </FieldLabel>
          <Switch
            id="enableAnnotation"
            checked={options.enableAnnotation}
            onCheckedChange={(val) => onChange({ enableAnnotation: val })}
          />
        </Field>
      </SettingsSection>

      <SettingsSection title="Audio">
        <Field orientation="horizontal">
          <FieldLabel htmlFor="enableSound">Page-turn sound</FieldLabel>
          <Switch
            id="enableSound"
            checked={options.enableSound}
            onCheckedChange={(val) => onChange({ enableSound: val })}
          />
        </Field>
      </SettingsSection>
    </>
  )
}
