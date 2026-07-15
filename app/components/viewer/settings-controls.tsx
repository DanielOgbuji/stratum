import type { ReactNode } from "react"
import { Field, FieldGroup, FieldLabel } from "~/components/ui/field"
import { Slider } from "~/components/ui/slider"
import { cn } from "~/lib/utils"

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

interface SliderNotchesProps {
  count: number
  className?: string
}

export function SliderNotches({ count, className }: Readonly<SliderNotchesProps>) {
  if (count < 2) return null
  return (
    <div className={cn("relative h-2 mx-1.5", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="absolute top-0 w-0 border-l-2 ml-[-0.5px] border-border h-1"
          style={{ left: `${(i / (count - 1)) * 100}%` }}
        />
      ))}
    </div>
  )
}

export function SettingsSection({ title, children }: Readonly<SettingsSectionProps>) {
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
}: Readonly<SettingsSliderFieldProps>) {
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
          onValueChange(next)
        }}
      />
    </Field>
  )
}
