"use client";

import { useId, useMemo, useState } from "react";

type ExerciseNameComboboxProps = {
  value: string;
  onChange: (value: string) => void;
  exerciseNames: string[];
  placeholder?: string;
  required?: boolean;
};

export function ExerciseNameCombobox({
  value,
  onChange,
  exerciseNames,
  placeholder = "Exercise name",
  required = false,
}: ExerciseNameComboboxProps) {
  const inputId = useId();
  const listId = useId();
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const query = value.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!query) {
      return [];
    }

    return exerciseNames
      .filter((exerciseName) => exerciseName.toLowerCase().includes(query))
      .filter((exerciseName) => exerciseName.toLowerCase() !== query)
      .slice(0, 6);
  }, [exerciseNames, query]);

  const showMatches = isFocused && matches.length > 0;

  function selectMatch(index: number) {
    const match = matches[index];

    if (!match) {
      return;
    }

    onChange(match);
    setActiveIndex(-1);
    setIsFocused(false);
  }

  return (
    <label className="relative grid gap-1 text-sm font-medium text-zinc-700">
      Exercise name
      <input
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() =>
          window.setTimeout(() => {
            setIsFocused(false);
            setActiveIndex(-1);
          }, 120)
        }
        onKeyDown={(event) => {
          if (!showMatches) {
            if (event.key === "ArrowDown" && matches.length > 0) {
              event.preventDefault();
              setIsFocused(true);
              setActiveIndex(0);
            }
            return;
          }

          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((index) => (index + 1) % matches.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) => (index <= 0 ? matches.length - 1 : index - 1));
          } else if (event.key === "Enter" && activeIndex >= 0) {
            event.preventDefault();
            selectMatch(activeIndex);
          } else if (event.key === "Escape") {
            event.preventDefault();
            setIsFocused(false);
            setActiveIndex(-1);
          }
        }}
        className="field"
        placeholder={placeholder}
        required={required}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showMatches}
        aria-controls={listId}
        aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
      />
      {showMatches ? (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] shadow-lg"
        >
          {matches.map((exerciseName, index) => (
            <button
              key={exerciseName}
              id={`${listId}-${index}`}
              type="button"
              role="option"
              aria-selected={activeIndex === index}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => {
                selectMatch(index);
              }}
              className={`block w-full px-3 py-2 text-left text-sm font-semibold text-[var(--primary-text)] focus:outline-none ${
                activeIndex === index ? "bg-[var(--accent)]" : "hover:bg-[var(--accent)] focus:bg-[var(--accent)]"
              }`}
            >
              {exerciseName}
            </button>
          ))}
        </div>
      ) : null}
    </label>
  );
}
