import * as React from "react";
import { HexColorPicker } from "react-colorful";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";

interface ColorPickerProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}

const PRESET_COLORS = [
  "#121212", // Default background
  "#1A1A1A",
  "#262626",
  "#0F172A", // Dark slate
  "#FFFFFF", // Default sheets
  "#AAAAAA", // Default cover
  "#888888", // Default spiral
  "#E2E8F0", // Slate light
];

export function ColorPicker({ value, onChange, id }: ColorPickerProps) {
  // Normalize color to uppercase hex
  const formattedValue = React.useMemo(() => {
    return value.toUpperCase();
  }, [value]);

  return (
    <div className="flex gap-2">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={id}
            variant="outline"
            className="size-8 p-0 cursor-pointer relative shrink-0 rounded-none border border-border"
            style={{ backgroundColor: formattedValue }}
            aria-label="Choose color"
          >
            <span className="sr-only">Choose color</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-3 flex flex-col gap-3 rounded-none" align="start">
          <HexColorPicker color={formattedValue} onChange={onChange} />
          
          <div className="flex flex-wrap gap-1.5 max-w-[200px]">
            {PRESET_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className="size-5 border border-border cursor-pointer transition-transform hover:scale-105 active:scale-95 rounded-none"
                style={{ backgroundColor: color }}
                onClick={() => onChange(color)}
                title={color}
              />
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <Input
        type="text"
        value={formattedValue}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 font-mono text-[11px] uppercase rounded-none h-8"
      />
    </div>
  );
}
