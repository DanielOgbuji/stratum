import type { SettingsTabProps } from "./settings-general";
import type { StratumAppInstance } from "~/hooks/use-stratum-viewer";
import { Field, FieldGroup, FieldLabel } from "~/components/ui/field";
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

interface SettingsTestingProps extends SettingsTabProps {
  app: StratumAppInstance | null;
}

export function SettingsTesting({
  options,
  onChange,
  app,
}: SettingsTestingProps) {
  return (
    <div className="flex flex-col gap-6">
      {/* Engine context */}
      <FieldGroup>
        <p className="text-xs text-muted-foreground">Engine context</p>

        <Field orientation="horizontal">
          <FieldLabel htmlFor="enableDebugLog">Debug console logs</FieldLabel>
          <Switch
            id="enableDebugLog"
            checked={options.enableDebugLog}
            onCheckedChange={(val) => onChange({ enableDebugLog: val })}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="maxTextureSize">Max texture limit</FieldLabel>
          <Select
            value={options.maxTextureSize.toString()}
            onValueChange={(val) =>
              onChange({ maxTextureSize: parseInt(val) })
            }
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
            onValueChange={(val) => onChange({ maxDPI: parseInt(val) })}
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
            onValueChange={(val) =>
              onChange({ pageRotation: parseInt(val) })
            }
          >
            <SelectTrigger id="pageRotation">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="0">0°</SelectItem>
                <SelectItem value="90">90° CW</SelectItem>
                <SelectItem value="180">180°</SelectItem>
                <SelectItem value="270">270° CCW</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>

      <Separator />

      {/* Device and controls */}
      <FieldGroup>
        <p className="text-xs text-muted-foreground">Device and controls</p>

        <Field orientation="horizontal">
          <FieldLabel htmlFor="restrictOrbitControl">
            Restrict 3D orbit control
          </FieldLabel>
          <Switch
            id="restrictOrbitControl"
            checked={options.restrictOrbitControl}
            onCheckedChange={(val) =>
              onChange({ restrictOrbitControl: val })
            }
          />
        </Field>

        <Field orientation="horizontal">
          <FieldLabel htmlFor="texturePowerOfTwo">
            Force power-of-two textures
          </FieldLabel>
          <Switch
            id="texturePowerOfTwo"
            checked={options.texturePowerOfTwo}
            onCheckedChange={(val) =>
              onChange({ texturePowerOfTwo: val })
            }
          />
        </Field>
      </FieldGroup>

      {app && (
        <>
          <Separator />
          <div className="flex flex-col gap-1.5">
            <p className="text-xs text-muted-foreground">Stats</p>
            <div className="bg-muted p-2.5 text-[11px] font-mono text-muted-foreground flex flex-col gap-0.5 border border-border">
              <span>Pages: {app.pageCount}</span>
              <span>RTL: {app.isRTL ? "Yes" : "No"}</span>
              <span>Viewport: 3D canvas active</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
