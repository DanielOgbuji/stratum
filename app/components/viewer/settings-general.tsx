import { useRef, useCallback, useEffect } from "react"
import type { ViewerOptions } from "~/hooks/use-stratum-viewer"
import { Field, FieldLabel } from "~/components/ui/field"
import { Button } from "~/components/ui/button"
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
import { FolderOpenIcon, XIcon } from "@phosphor-icons/react"
import { ColorPicker } from "~/components/ui/color-picker"
import {
  SettingsSection,
  SettingsSliderField,
} from "~/components/viewer/settings-controls"

export interface SettingsTabProps {
  options: ViewerOptions
  onChange: (options: Partial<ViewerOptions>) => void
}

export function SettingsGeneral({ options, onChange }: Readonly<SettingsTabProps>) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const blobUrlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
    }
  }, [])

  const handleBackgroundImageChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      if (!file) return
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
      const url = URL.createObjectURL(file)
      blobUrlRef.current = url
      onChange({ backgroundImage: url, backGroundSize: "cover" })
      event.target.value = ""
    },
    [onChange]
  )

  const clearBackgroundImage = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
    onChange({ backgroundImage: "" })
  }, [onChange])

  const openBackgroundImagePicker = useCallback(() => {
    fileInputRef.current?.click()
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
            onChange={handleBackgroundImageChange}
            accept="image/*"
            className="hidden"
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={openBackgroundImagePicker}
            >
              <FolderOpenIcon data-icon="inline-start" />
              {options.backgroundImage ? "Change image" : "Upload image"}
            </Button>
            {options.backgroundImage && (
              <Button
                variant="outline"
                size="icon"
                onClick={clearBackgroundImage}
                title="Remove background image"
              >
                <XIcon />
              </Button>
            )}
          </div>
        </Field>

        {options.backgroundImage && (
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
                  <SelectItem value="auto">Cover (default)</SelectItem>
                  <SelectItem value="contain">Contain</SelectItem>
                  <SelectItem value="cover">Stretch cover</SelectItem>
                  <SelectItem value="tile">Tile</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}

        {options.backgroundImage && options.backGroundSize === "tile" && (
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
          max={3}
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

      <Separator />

      {/* Canvas padding */}
      <SettingsSection title="Canvas padding">
        <SettingsSliderField
          id="paddingTop"
          label="Top"
          value={options.paddingTop}
          unit="px"
          min={0}
          max={200}
          step={4}
          onValueChange={(paddingTop) => onChange({ paddingTop })}
        />
        <SettingsSliderField
          id="paddingBottom"
          label="Bottom"
          value={options.paddingBottom}
          unit="px"
          min={0}
          max={200}
          step={4}
          onValueChange={(paddingBottom) => onChange({ paddingBottom })}
        />
        <SettingsSliderField
          id="paddingLeft"
          label="Left"
          value={options.paddingLeft}
          unit="px"
          min={0}
          max={200}
          step={4}
          onValueChange={(paddingLeft) => onChange({ paddingLeft })}
        />
        <SettingsSliderField
          id="paddingRight"
          label="Right"
          value={options.paddingRight}
          unit="px"
          min={0}
          max={200}
          step={4}
          onValueChange={(paddingRight) => onChange({ paddingRight })}
        />
      </SettingsSection>

      <Separator />

      {/* Annotations */}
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

      <Separator />

      {/* Sound */}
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
    </div>
  )
}
