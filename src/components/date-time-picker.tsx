"use client";

import { CalendarDays } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type DateTimePickerProps = {
  value: string;
  onChange: (value: string) => void;
  name?: string;
  label?: string;
  required?: boolean;
};

export function DateTimePicker({ value, onChange, name, label = "Date and time", required = false }: DateTimePickerProps) {
  const pickerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(() => splitDateTime(value).date);
  const [draftTime, setDraftTime] = useState(() => splitDateTime(value).time);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function closeOnOutsideClick(event: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [isOpen]);

  function openPicker() {
    const draft = splitDateTime(value);
    setDraftDate(draft.date);
    setDraftTime(draft.time);
    setIsOpen(true);
  }

  function saveDraft() {
    if (!draftDate) {
      return;
    }

    onChange(`${draftDate}T${draftTime || "12:00"}`);
    setIsOpen(false);
  }

  return (
    <div ref={pickerRef} className="relative grid gap-1 text-sm font-medium text-zinc-700">
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}
      <span className="text-xs font-bold uppercase tracking-wide text-[var(--accent-secondary)]">{label}</span>
      <button type="button" className="field flex items-center justify-between text-left" onClick={openPicker}>
        <span>{formatDateTime(value)}</span>
        <CalendarDays className="h-4 w-4 text-[var(--secondary-text)]" />
      </button>

      {isOpen ? (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xl sm:right-auto sm:w-80">
          <div className="grid gap-3">
            <label className="grid gap-1 text-sm font-semibold text-[var(--secondary-text)]">
              Date
              <input
                type="date"
                value={draftDate}
                onChange={(event) => setDraftDate(event.target.value)}
                className="field"
              />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-[var(--secondary-text)]">
              Time
              <input
                type="time"
                value={draftTime}
                onChange={(event) => setDraftTime(event.target.value)}
                className="field"
              />
            </label>
          </div>

          <div className="mt-3 flex justify-end gap-2">
            <button type="button" className="secondary-button min-h-10" onClick={() => setIsOpen(false)}>
              Cancel
            </button>
            <button type="button" className="primary-button min-h-10 px-4" onClick={saveDraft}>
              OK
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function splitDateTime(value: string) {
  const [date = "", time = "12:00"] = value.split("T");
  return { date, time: time.slice(0, 5) };
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Choose date and time";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
