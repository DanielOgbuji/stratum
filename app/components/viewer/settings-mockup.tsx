import type { SettingsTabProps } from "./settings-general";
import type { StratumAppInstance } from "~/hooks/use-stratum-viewer";
import { Field, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Slider } from "~/components/ui/slider";
import { Switch } from "~/components/ui/switch";
import { Button } from "~/components/ui/button";
import { Separator } from "~/components/ui/separator";
import { ArrowsClockwise } from "@phosphor-icons/react";

interface SettingsMockupProps extends SettingsTabProps {
  app: StratumAppInstance | null;
}

function SliderField({
  label,
  value,
  unit,
  min,
  max,
  step,
  onValueChange,
}: {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  onValueChange: (val: number) => void;
}) {
  return (
    <Field>
      <div className="flex items-center justify-between">
        <FieldLabel>{label}</FieldLabel>
        <span className="text-xs text-muted-foreground font-mono">
          {value}
          {unit}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onValueChange(v)}
      />
    </Field>
  );
}

function PageCurvatureGroup({
  label,
  pageValue,
  onAngleChange,
  onCurveChange,
}: {
  label: string;
  pageValue: { x: number; y: number };
  onAngleChange: (x: number) => void;
  onCurveChange: (y: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[11px] text-foreground">{label}</p>
      <SliderField
        label="Sheet angle"
        value={pageValue.x}
        unit="°"
        min={0}
        max={180}
        step={1}
        onValueChange={onAngleChange}
      />
      <SliderField
        label="Curve angle"
        value={pageValue.y}
        unit="°"
        min={0}
        max={180}
        step={1}
        onValueChange={onCurveChange}
      />
    </div>
  );
}

export function SettingsMockup({ options, onChange, app }: SettingsMockupProps) {
  return (
    <div className="flex flex-col gap-6">
      <FieldGroup>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="mockupMode">Mockup mode</FieldLabel>
          <Switch
            id="mockupMode"
            checked={options.mockupMode}
            onCheckedChange={(val) => onChange({ mockupMode: val })}
          />
        </Field>
      </FieldGroup>

      {options.mockupMode && (
        <>
          <Separator />

          {/* 3D scene orientation */}
          <FieldGroup>
            <p className="text-xs text-muted-foreground">
              3D scene orientation
            </p>

            <SliderField
              label="Tilt up (X)"
              value={options.sceneR.y}
              unit="°"
              min={-90}
              max={90}
              step={1}
              onValueChange={(y) =>
                onChange({ sceneR: { ...options.sceneR, y } })
              }
            />

            <SliderField
              label="Tilt left (Z)"
              value={options.sceneR.x}
              unit="°"
              min={-90}
              max={90}
              step={1}
              onValueChange={(x) =>
                onChange({ sceneR: { ...options.sceneR, x } })
              }
            />

            <SliderField
              label="Camera zoom"
              value={options.cameraZ.y}
              unit="px"
              min={400}
              max={3500}
              step={10}
              onValueChange={(zY) =>
                onChange({ cameraZ: { ...options.cameraZ, y: zY } })
              }
            />
          </FieldGroup>

          <Separator />

          {/* Sheet curvature */}
          <FieldGroup>
            <p className="text-xs text-muted-foreground">Sheet curvature</p>

            <PageCurvatureGroup
              label="Page 1 (previous left)"
              pageValue={options.page1}
              onAngleChange={(x) =>
                onChange({ page1: { ...options.page1, x } })
              }
              onCurveChange={(y) =>
                onChange({ page1: { ...options.page1, y } })
              }
            />

            <PageCurvatureGroup
              label="Page 2 (active spread)"
              pageValue={options.page2}
              onAngleChange={(x) =>
                onChange({ page2: { ...options.page2, x } })
              }
              onCurveChange={(y) =>
                onChange({ page2: { ...options.page2, y } })
              }
            />

            <PageCurvatureGroup
              label="Page 3 (next right)"
              pageValue={options.page3}
              onAngleChange={(x) =>
                onChange({ page3: { ...options.page3, x } })
              }
              onCurveChange={(y) =>
                onChange({ page3: { ...options.page3, y } })
              }
            />
          </FieldGroup>

          <Separator />

          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              if (app?.viewer) {
                app.resize();
                app.viewer.refresh();
              }
            }}
          >
            <ArrowsClockwise data-icon="inline-start" />
            Force redraw
          </Button>
        </>
      )}
    </div>
  );
}
