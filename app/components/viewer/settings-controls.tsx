import type { ReactNode } from "react"
import { Field, FieldGroup, FieldLabel } from "~/components/ui/field"
import { Slider } from "~/components/ui/slider"

interface SettingsSectionProps {
  title: string
  children: ReactNode
}

interface SettingsSliderFieldProps {
  id?: string
  label: string
  value: number
  valueLabel?: ReactNode
  unit?: string
  min: number
  max: number
  step: number
  onValueChange: (value: number) => void
}

export function SettingsSection({ title, children }: SettingsSectionProps) {
  return (
    <FieldGroup>
      <p className="font-heading text-sm text-muted-foreground">{title}</p>
      {children}
    </FieldGroup>
  )
}

export function SettingsSliderField({
  id,
  label,
  value,
  valueLabel,
  unit = "",
  min,
  max,
  step,
  onValueChange,
}: SettingsSliderFieldProps) {
  return (
    <Field>
      <div className="flex items-center justify-between">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <span className="font-mono text-xs text-muted-foreground">
          {valueLabel ?? `${value}${unit}`}
        </span>
      </div>
      <Slider
        id={id}
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([next]) => {
          if (next !== undefined) {
            onValueChange(next)
          }
        }}
      />
    </Field>
  )
}
