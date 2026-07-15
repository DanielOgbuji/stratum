import type { SettingsTabProps } from "~/components/viewer/settings-general"
import { SettingsSection, SettingsSliderField, SliderNotches } from "~/components/viewer/settings-controls"

export function CanvasPaddingSection({ options, onChange }: Readonly<SettingsTabProps>) {
  return (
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
      <SliderNotches count={21} className="-mt-2" />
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
      <SliderNotches count={21} className="-mt-2" />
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
      <SliderNotches count={21} className="-mt-2" />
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
      <SliderNotches count={21} className="-mt-2" />
    </SettingsSection>
  )
}
