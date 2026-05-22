import type { SettingsTabProps } from "./settings-general";
import { Field, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Slider } from "~/components/ui/slider";
import { Switch } from "~/components/ui/switch";
import { Separator } from "~/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";

export function SettingsFlipbook({ options, onChange }: SettingsTabProps) {
  if (options.viewerType !== "flipbook") {
    return (
      <p className="text-xs text-muted-foreground py-4">
        Switch to the flipbook viewer type to configure these settings.
      </p>
    );
  }

  const is3DActive =
    options.is3D !== false && options.is3D !== "false";

  return (
    <div className="flex flex-col gap-6">
      {/* Physics and 3D */}
      <FieldGroup>
        <p className="font-heading text-sm text-muted-foreground">Physics and 3D</p>

        <Field>
          <FieldLabel htmlFor="is3D">Rendering mode</FieldLabel>
          <Select
            value={options.is3D.toString()}
            onValueChange={(val) =>
              onChange({
                is3D:
                  val === "true" ? true : val === "false" ? false : val,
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
                <div className="flex gap-1">
                  <Input
                    id="color3DCover"
                    type="color"
                    value={options.color3DCover}
                    onChange={(e) =>
                      onChange({ color3DCover: e.target.value })
                    }
                    className="w-8 p-0.5 cursor-pointer"
                  />
                  <Input
                    type="text"
                    value={options.color3DCover}
                    onChange={(e) =>
                      onChange({ color3DCover: e.target.value })
                    }
                    className="flex-1 min-w-0 font-mono text-[10px]"
                  />
                </div>
              </Field>

              <Field>
                <FieldLabel htmlFor="color3DSheets">Sheet color</FieldLabel>
                <div className="flex gap-1">
                  <Input
                    id="color3DSheets"
                    type="color"
                    value={options.color3DSheets}
                    onChange={(e) =>
                      onChange({ color3DSheets: e.target.value })
                    }
                    className="w-8 p-0.5 cursor-pointer"
                  />
                  <Input
                    type="text"
                    value={options.color3DSheets}
                    onChange={(e) =>
                      onChange({ color3DSheets: e.target.value })
                    }
                    className="flex-1 min-w-0 font-mono text-[10px]"
                  />
                </div>
              </Field>
            </div>

            <Field>
              <div className="flex items-center justify-between">
                <FieldLabel htmlFor="flexibility">Paper flexibility</FieldLabel>
                <span className="text-xs text-muted-foreground font-mono">
                  {options.flexibility}
                </span>
              </div>
              <Slider
                id="flexibility"
                value={[options.flexibility]}
                min={0}
                max={5}
                step={0.1}
                onValueChange={([val]) => onChange({ flexibility: val })}
              />
            </Field>
          </>
        )}
      </FieldGroup>

      <Separator />

      {/* Anatomy and spine */}
      <FieldGroup>
        <p className="font-heading text-sm text-muted-foreground">Anatomy and spine</p>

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
            <div className="flex gap-2">
              <Input
                id="spiralColor"
                type="color"
                value={options.spiralColor}
                onChange={(e) => onChange({ spiralColor: e.target.value })}
                className="w-10 p-0.5 cursor-pointer"
              />
              <Input
                type="text"
                value={options.spiralColor}
                onChange={(e) => onChange({ spiralColor: e.target.value })}
                className="flex-1 font-mono"
              />
            </div>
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
      </FieldGroup>

      <Separator />

      {/* Layout and duration */}
      <FieldGroup>
        <p className="font-heading text-sm text-muted-foreground">Layout and duration</p>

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

        <Field>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="duration">Flip duration</FieldLabel>
            <span className="text-xs text-muted-foreground font-mono">
              {options.duration}ms
            </span>
          </div>
          <Slider
            id="duration"
            value={[options.duration]}
            min={100}
            max={3000}
            step={50}
            onValueChange={([val]) => onChange({ duration: val })}
          />
        </Field>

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
      </FieldGroup>
    </div>
  );
}
