import type { SettingsTabProps } from "./settings-general"
import { Field, FieldLabel } from "~/components/ui/field"
import { Switch } from "~/components/ui/switch"
import { Separator } from "~/components/ui/separator"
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
} from "~/components/viewer/settings-controls"

export function SettingsFlipbook({ options, onChange }: SettingsTabProps) {
  if (options.viewerType !== "flipbook") {
    return (
      <p className="py-4 text-xs text-muted-foreground">
        Switch to the flipbook viewer type to configure these settings.
      </p>
    )
  }

  const is3DActive = options.is3D !== false && options.is3D !== "false"

  return (
    <div className="flex flex-col gap-6">
      {/* Physics and 3D */}
      <SettingsSection title="Physics and 3D">
        <Field>
          <FieldLabel htmlFor="is3D">Rendering mode</FieldLabel>
          <Select
            value={options.is3D.toString()}
            onValueChange={(val) =>
              onChange({
                is3D: val === "true" ? true : val === "false" ? false : val,
              })
            }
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

            {options.is3D !== "flat3D" && (
              <>
                <SettingsSliderField
                  id="flipbook3DTiltAngleUp"
                  label="Upward tilt angle"
                  value={options.flipbook3DTiltAngleUp}
                  unit="°"
                  min={0}
                  max={90}
                  step={1}
                  onValueChange={(flipbook3DTiltAngleUp) =>
                    onChange({ flipbook3DTiltAngleUp })
                  }
                />
                <SettingsSliderField
                  id="flipbook3DTiltAngleLeft"
                  label="Left tilt angle"
                  value={options.flipbook3DTiltAngleLeft}
                  unit="°"
                  min={-90}
                  max={90}
                  step={1}
                  onValueChange={(flipbook3DTiltAngleLeft) =>
                    onChange({ flipbook3DTiltAngleLeft })
                  }
                />
              </>
            )}
          </>
        )}
      </SettingsSection>

      <Separator />

      {/* Anatomy and spine */}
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

      <Separator />

      {/* Layout and duration */}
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
    </div>
  )
}
