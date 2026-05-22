import * as React from "react";
import type { ViewerOptions } from "~/hooks/use-stratum-viewer";
import { Field, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Slider } from "~/components/ui/slider";
import { Button } from "~/components/ui/button";
import { Separator } from "~/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { FolderOpen } from "@phosphor-icons/react";

export interface SettingsTabProps {
  options: ViewerOptions;
  onChange: (options: Partial<ViewerOptions>) => void;
}

export function SettingsGeneral({ options, onChange }: SettingsTabProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleBGImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      if (typeof window !== "undefined") {
        (
          window as unknown as { parent: { lastBackground?: string } }
        ).parent.lastBackground = url;
      }
      onChange({ backGroundSize: "cover" });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Viewer style */}
      <FieldGroup>
        <p className="font-heading text-sm text-muted-foreground">Viewer style</p>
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
      </FieldGroup>

      <Separator />

      {/* Canvas backdrop */}
      <FieldGroup>
        <p className="font-heading text-sm text-muted-foreground">Canvas backdrop</p>
        <Field>
          <FieldLabel htmlFor="bgColor">Background color</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="bgColor"
              type="color"
              value={options.backgroundColor}
              onChange={(e) => onChange({ backgroundColor: e.target.value })}
              className="w-10 p-0.5 cursor-pointer"
            />
            <Input
              type="text"
              value={options.backgroundColor}
              onChange={(e) => onChange({ backgroundColor: e.target.value })}
              className="flex-1 font-mono"
            />
          </div>
        </Field>

        <Field>
          <FieldLabel>Background image</FieldLabel>
          <input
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
            <FolderOpen data-icon="inline-start" />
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
            <Field>
              <div className="flex items-center justify-between">
                <FieldLabel>Tile X repeat</FieldLabel>
                <span className="text-xs text-muted-foreground font-mono">
                  {options.backGroundRepeat.x}
                </span>
              </div>
              <Slider
                value={[options.backGroundRepeat.x]}
                min={1}
                max={50}
                step={1}
                onValueChange={([x]) =>
                  onChange({
                    backGroundRepeat: { ...options.backGroundRepeat, x },
                  })
                }
              />
            </Field>
            <Field>
              <div className="flex items-center justify-between">
                <FieldLabel>Tile Y repeat</FieldLabel>
                <span className="text-xs text-muted-foreground font-mono">
                  {options.backGroundRepeat.y}
                </span>
              </div>
              <Slider
                value={[options.backGroundRepeat.y]}
                min={1}
                max={50}
                step={1}
                onValueChange={([y]) =>
                  onChange({
                    backGroundRepeat: { ...options.backGroundRepeat, y },
                  })
                }
              />
            </Field>
          </>
        )}
      </FieldGroup>

      <Separator />

      {/* Interface */}
      <FieldGroup>
        <p className="font-heading text-sm text-muted-foreground">Interface</p>
        <Field>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="zoomRatio">Zoom ratio</FieldLabel>
            <span className="text-xs text-muted-foreground font-mono">
              {options.zoomRatio.toFixed(1)}x
            </span>
          </div>
          <Slider
            id="zoomRatio"
            value={[options.zoomRatio]}
            min={1.1}
            max={3.0}
            step={0.1}
            onValueChange={([val]) => onChange({ zoomRatio: val })}
          />
        </Field>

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
      </FieldGroup>
    </div>
  );
}
