import type { SettingsTabProps } from "./settings-general"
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

type SettingsTestingProps = SettingsTabProps

export function SettingsTesting({
  options,
  onChange,
}: Readonly<SettingsTestingProps>) {
  return (
    <div className="flex flex-col gap-6">
      <SettingsSection title="Engine context">
        <Field>
          <FieldLabel htmlFor="maxTextureSize">Max texture limit</FieldLabel>
          <Select
            value={options.maxTextureSize.toString()}
            onValueChange={(val) => onChange({ maxTextureSize: Number.parseInt(val) })}
          >
            <SelectTrigger id="maxTextureSize">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="1024">1024px (mobile)</SelectItem>
                <SelectItem value="1600">1600px (medium)</SelectItem>
                <SelectItem value="2048">2048px (balanced)</SelectItem>
                <SelectItem value="3200">3200px (high quality)</SelectItem>
                <SelectItem value="4096">4096px (ultra)</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="maxDPI">Max canvas DPI</FieldLabel>
          <Select
            value={options.maxDPI.toString()}
            onValueChange={(val) => onChange({ maxDPI: Number.parseInt(val) })}
          >
            <SelectTrigger id="maxDPI">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="1">1x DPI (performance)</SelectItem>
                <SelectItem value="2">2x DPI (standard retina)</SelectItem>
                <SelectItem value="3">3x DPI (high density)</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="pageRotation">Page rotation</FieldLabel>
          <Select
            value={options.pageRotation.toString()}
            onValueChange={(val) => onChange({ pageRotation: Number.parseInt(val) })}
          >
            <SelectTrigger id="pageRotation">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="0">0 deg</SelectItem>
                <SelectItem value="90">90 deg CW</SelectItem>
                <SelectItem value="180">180 deg</SelectItem>
                <SelectItem value="270">270 deg CCW</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      </SettingsSection>


    </div>
  )
}
