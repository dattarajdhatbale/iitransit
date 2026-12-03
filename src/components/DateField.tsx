// ─────────────────────────────────────────────────────────────────────────────
// src/components/DateField.tsx
//
// A date or time field that shows its value the Indian way ("Thu, 3 Dec 2026", "22:30") and
// opens the phone's own picker when tapped. The real <input> sits invisibly over the field, so
// keyboard, screen readers, `required` and form submission all work as with a normal input.
// ─────────────────────────────────────────────────────────────────────────────

import { CalendarIcon, ClockIcon } from "./ixIcons";
import { formatFullDate } from "../utils/rideDisplay";
import { cn } from "../utils/cn";

export function DateField({
  label,
  name,
  value,
  onChange,
  kind = "date",
  min,
  required,
  placeholder,
}: {
  label: string;
  name: string;
  value: string; // "2026-12-03" for a date, "22:30" for a time, "" when empty
  onChange: (value: string) => void;
  kind?: "date" | "time";
  min?: string;
  required?: boolean;
  placeholder?: string;
}) {
  const shown = value ? (kind === "date" ? formatFullDate(value) : value) : placeholder ?? (kind === "date" ? "Choose a date" : "Choose a time");

  return (
    <label className="ix-field">
      <span className="ix-field__label" aria-hidden="true">
        {label}
      </span>
      <span
        className={cn("ix-field__value", kind === "time" && "ix-field__value--mono", !value && "is-empty")}
        aria-hidden="true"
      >
        {shown}
      </span>
      <span className="ix-field__icon">{kind === "date" ? <CalendarIcon /> : <ClockIcon />}</span>
      <input
        className="ix-field__native"
        type={kind}
        name={name}
        value={value}
        min={min}
        required={required}
        aria-label={label.charAt(0) + label.slice(1).toLowerCase()}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            // Older browsers open their picker on focus instead.
          }
        }}
      />
    </label>
  );
}
