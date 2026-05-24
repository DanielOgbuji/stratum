import * as React from "react"
import type { ViewerOptions } from "~/hooks/use-stratum-viewer"
import { Field, FieldLabel } from "~/components/ui/field"
import { Button } from "~/components/ui/button"
import { Separator } from "~/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import { FolderOpenIcon } from "@phosphor-icons/react"
import { ColorPicker } from "~/components/ui/color-picker"
import {
  SettingsSection,
  SettingsSliderField,
} from "~/components/viewer/settings-controls"

export interface SettingsTabProps {
  options: ViewerOptions
  onChange: (options: Partial<ViewerOptions>) => void
}

interface ParentWindowWithBackground extends Window {
  lastBackground?: string
}

export function SettingsGeneral({ options, onChange }: SettingsTabProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const lastUrlRef = React.useRef<string | null>(null)

  const handleBGImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const previousUrl = lastUrlRef.current
      const url = URL.createObjectURL(file)

      if (typeof window !== "undefined") {
        try {
          (window.parent as ParentWindowWithBackground).lastBackground = url
        } catch (error) {
          // Cross-origin parent access may fail; continue with local state
        }
      }
      lastUrlRef.current = url

      if (previousUrl) URL.revokeObjectURL(previousUrl)

      onChange({ backGroundSize: "cover" })
    }
  }

  React.useEffect(() => {
    return () => {
      if (lastUrlRef.current) {
        URL.revokeObjectURL(lastUrlRef.current)
      }
    }
  }, [])

  return (
    <div className="flex flex-col gap-6">
      {/* Viewer style */}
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
      </SettingsSection>

      <Separator />

      {/* Canvas backdrop */}
      <SettingsSection title="Canvas backdrop">
        <Field>
          <FieldLabel htmlFor="bgColor">Background color</FieldLabel>
          <ColorPicker
            id="bgColor"
            value={options.backgroundColor}
            onChange={(val) => onChange({ backgroundColor: val })}
          />
        </Field>

        <Field>
          <FieldLabel>Background image</FieldLabel>
          <input
            id="bgImage"
            title="bgImage"
            type="file"
            ref={fileInputRef}
            onChange={handleBGImageChange}
            accept="image/*"
            className="hidden"
          />
          <Button
            variant="outline"
            className="w-full"
            onClick={() => fileInputRef.current?.click()}
          >
            <FolderOpenIcon data-icon="inline-start" />
            Upload image
          </Button>
        </Field>

        {options.backGroundSize !== "auto" && (
          <Field>
            <FieldLabel htmlFor="bgSize">Background size</FieldLabel>
            <Select
              value={options.backGroundSize}
              onValueChange={(val) => onChange({ backGroundSize: val })}
            >
              <SelectTrigger id="bgSize">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="auto">Auto</SelectItem>
                  <SelectItem value="contain">Contain</SelectItem>
                  <SelectItem value="cover">Cover</SelectItem>
                  <SelectItem value="tile">Tile</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}

        {options.backGroundSize === "tile" && (
          <>
            <SettingsSliderField
              id="tileXRepeat"
              label="Tile X repeat"
              value={options.backGroundRepeat.x}
              min={1}
              max={50}
              step={1}
              onValueChange={(x) =>
                onChange({
                  backGroundRepeat: { ...options.backGroundRepeat, x },
                })
              }
            />
            <SettingsSliderField
              id="tileYRepeat"
              label="Tile Y repeat"
              value={options.backGroundRepeat.y}
              min={1}
              max={50}
              step={1}
              onValueChange={(y) =>
                onChange({
                  backGroundRepeat: { ...options.backGroundRepeat, y },
                })
              }
            />
          </>
        )}
      </SettingsSection>

      <Separator />

      {/* Interface */}
      <SettingsSection title="Interface">
        <SettingsSliderField
          id="zoomRatio"
          label="Zoom ratio"
          value={options.zoomRatio}
          valueLabel={`${options.zoomRatio.toFixed(1)}x`}
          min={1.1}
          max={3.0}
          step={0.1}
          onValueChange={(zoomRatio) => onChange({ zoomRatio })}
        />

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
    </div>
  )
}
