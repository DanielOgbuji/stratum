import { useRef, useCallback, useEffect } from "react"
import type { SettingsTabProps } from "~/components/viewer/settings-general"
import { Field, FieldLabel } from "~/components/ui/field"
import { Button } from "~/components/ui/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import { FolderOpenIcon, XIcon } from "@phosphor-icons/react"
import {
  SettingsSection,
  SettingsSliderField,
} from "~/components/viewer/settings-controls"

export function CanvasBackdropSection({ options, onChange }: Readonly<SettingsTabProps>) {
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
    <SettingsSection title="Canvas backdrop">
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
  )
}
