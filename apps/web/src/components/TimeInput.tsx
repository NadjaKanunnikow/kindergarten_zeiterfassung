import { formatTime, parseTimeInput } from '@kita/core';

interface TimeInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  'aria-label'?: string;
}

/** Formats minutes as "HH:MM" for a time field, e.g. 480 → "08:00". */
export function toTimeText(minutes: number): string {
  return formatTime(minutes).padStart(5, '0');
}

/**
 * Time field that accepts short forms like "16" or "1630" and shows "16:00" right after leaving the field.
 * A text field instead of type="time" keeps the 24-hour format on every device.
 */
export function TimeInput({ value, onChange, disabled, 'aria-label': ariaLabel }: TimeInputProps) {
  function handleChange(text: string) {
    const minutes = /^\d{4}$/.test(text) ? parseTimeInput(text) : null;
    onChange(minutes === null ? text : toTimeText(minutes));
  }

  function handleBlur() {
    const minutes = parseTimeInput(value);
    if (minutes !== null) {
      onChange(toTimeText(minutes));
    }
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="hh:mm"
      maxLength={5}
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(event) => handleChange(event.target.value)}
      onBlur={handleBlur}
    />
  );
}
