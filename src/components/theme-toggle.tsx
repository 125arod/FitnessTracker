"use client";

import { useTheme } from "@/components/theme-provider";
import type { ThemePreference } from "@/lib/theme";

const options: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function ThemeToggle() {
  const { preference, resolvedTheme, setPreference } = useTheme();

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-[var(--primary-text)]">Theme</h2>
          <p className="mt-1 text-sm text-[var(--secondary-text)]">
            Current appearance: {resolvedTheme === "dark" ? "Dark" : "Light"}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border)] bg-[var(--elevated-surface)] p-1">
          {options.map((option) => {
            const selected = preference === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setPreference(option.value)}
                className={`min-h-10 rounded-md px-3 text-sm font-bold transition-colors ${
                  selected
                    ? "bg-[var(--accent)] text-[var(--button-text)]"
                    : "text-[var(--secondary-text)] hover:bg-[var(--hover)] hover:text-[var(--primary-text)]"
                }`}
                aria-pressed={selected}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
