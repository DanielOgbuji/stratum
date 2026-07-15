import type { SettingsTabProps } from "../settings-general"
import { Field, FieldLabel } from "~/components/ui/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import { ColorPicker } from "~/components/ui/color-picker"
import {
  SettingsSection,
  SettingsSliderField,
  SliderNotches,
} from "~/components/viewer/settings-controls"

export function Physics3DSection({ options, onChange }: Readonly<SettingsTabProps>) {
  const is3DActive = options.is3D !== false && options.is3D !== "false"

  return (
    <SettingsSection title="Physics and 3D">
      <Field>
        <FieldLabel htmlFor="is3D">Rendering mode</FieldLabel>
        <Select
          value={options.is3D.toString()}
          onValueChange={(val) => {
            let parsed: string | boolean = val
            if (val === "true") parsed = true
            else if (val === "false") parsed = false
            onChange({ is3D: parsed })
          }}
        >
          <SelectTrigger id="is3D">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="true">WebGL 3D</SelectItem>
              <SelectItem value="false">CSS 2D</SelectItem>
              <SelectItem value="flat3D">Hybrid flat 3D</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      {is3DActive && (
        <>
          <Field>
            <FieldLabel htmlFor="cover3DType">3D cover style</FieldLabel>
            <Select
              value={options.cover3DType}
              onValueChange={(val) => onChange({ cover3DType: val })}
            >
              <SelectTrigger id="cover3DType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="none">Soft cover</SelectItem>
                  <SelectItem value="plain">Plain hard cover</SelectItem>
                  <SelectItem value="basic">Basic spine cover</SelectItem>
                  <SelectItem value="ridge">Spine ridge cover</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor="color3DCover">Cover color</FieldLabel>
              <ColorPicker
                id="color3DCover"
                value={options.color3DCover}
                onChange={(val) => onChange({ color3DCover: val })}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="color3DSheets">Sheet color</FieldLabel>
              <ColorPicker
                id="color3DSheets"
                value={options.color3DSheets}
                onChange={(val) => onChange({ color3DSheets: val })}
              />
            </Field>
          </div>

          <SettingsSliderField
            id="flexibility"
            label="Paper flexibility"
            value={options.flexibility}
            min={0}
            max={5}
            step={0.1}
            onValueChange={(flexibility) => onChange({ flexibility })}
          />
          <SliderNotches count={26} className="-mt-2" />

           {/* Tilt angles hidden */}
        </>
      )}
    </SettingsSection>
  )
}
