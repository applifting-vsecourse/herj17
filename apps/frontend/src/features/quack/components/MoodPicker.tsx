import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { MOOD_EMOJI } from "@/lib/moods"

import type { QuackMood } from "@/features/quack/api/quackSchemas"

type MoodPickerProps = {
  value?: QuackMood
  onChange: (mood: QuackMood | undefined) => void
  isDisabled?: boolean
}

// One optional mood; clicking the selected one clears it.
export function MoodPicker({ value, onChange, isDisabled }: MoodPickerProps) {
  return (
    <ToggleGroup
      type="single"
      value={value ?? ""}
      onValueChange={(val) => onChange(val === "" ? undefined : (val as QuackMood))}
      disabled={isDisabled}
    >
      {(Object.entries(MOOD_EMOJI) as [QuackMood, string][]).map(([mood, emoji]) => (
        <ToggleGroupItem
          key={mood}
          value={mood}
          aria-label={mood}
          className="text-base"
        >
          {emoji}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
