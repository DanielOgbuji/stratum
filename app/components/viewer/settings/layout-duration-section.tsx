import type { SettingsTabProps } from "../settings-general"
import { Field, FieldLabel } from "~/components/ui/field"
import { Switch } from "~/components/ui/switch"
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

export function LayoutDurationSection({ options, onChange }: Readonly<SettingsTabProps>) {
  return (
    <SettingsSection title="Layout and duration">
      <Field>
        <FieldLabel htmlFor="pageMode">Page mode</FieldLabel>
        <Select
          value={options.pageMode}
          onValueChange={(val) => onChange({ pageMode: val })}
        >
          <SelectTrigger id="pageMode">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="auto">Auto layout</SelectItem>
              <SelectItem value="single">Single page</SelectItem>
              <SelectItem value="double">Double page</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      {options.pageMode === "single" && (
        <Field orientation="horizontal">
          <FieldLabel htmlFor="bookletMode">Booklet layout</FieldLabel>
          <Switch
            id="bookletMode"
            checked={options.bookletMode}
            onCheckedChange={(val) => onChange({ bookletMode: val })}
          />
        </Field>
      )}

      <Field>
        <FieldLabel htmlFor="readDirection">Reading direction</FieldLabel>
        <Select
          value={options.readDirection}
          onValueChange={(val) => onChange({ readDirection: val })}
        >
          <SelectTrigger id="readDirection">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="ltr">Left to right</SelectItem>
              <SelectItem value="rtl">Right to left</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <SettingsSliderField
        id="duration"
        label="Flip duration"
        value={options.duration}
        unit="ms"
        min={100}
        max={3000}
        step={50}
        onValueChange={(duration) => onChange({ duration })}
      />
      <SliderNotches count={30} className="-mt-2" />

      <Field>
        <FieldLabel htmlFor="flipbookHardPages">Hard pages</FieldLabel>
        <Select
          value={options.flipbookHardPages}
          onValueChange={(val) => onChange({ flipbookHardPages: val })}
        >
          <SelectTrigger id="flipbookHardPages">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="none">Flexible pages</SelectItem>
              <SelectItem value="cover">Hard cover only</SelectItem>
              <SelectItem value="all">All pages stiff</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor="pageSize">Page size mode</FieldLabel>
        <Select
          value={options.pageSize}
          onValueChange={(val) => onChange({ pageSize: val })}
        >
          <SelectTrigger id="pageSize">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="auto">Auto</SelectItem>
              <SelectItem value="single">Single</SelectItem>
              <SelectItem value="dbl_int">Double internal</SelectItem>
              <SelectItem value="dbl_cover_back">
                Double cover back
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </SettingsSection>
  )
}
