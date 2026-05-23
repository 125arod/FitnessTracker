"use client";

import { useState } from "react";
import { updateActivityHistory } from "@/lib/actions";
import { DateTimePicker } from "@/components/date-time-picker";

type ActivityHistoryEditFormProps = {
  activity: {
    id: string;
    name: string;
    occurredAt: Date;
    durationMinutes: number | null;
    quantity: number | null;
    calories: number | null;
    distance: number | null;
    intensity: string | null;
    sportOpponent: string | null;
    sportLocation: string | null;
    sportResult: string | null;
    sportPoints: number | null;
    sportGoals: number | null;
    sportAssists: number | null;
    sportScoreFor: number | null;
    sportScoreAgainst: number | null;
    notes: string | null;
    activityType: { category: string };
  };
};

export function ActivityHistoryEditForm({ activity }: ActivityHistoryEditFormProps) {
  const [dateTime, setDateTime] = useState(() => toLocalDateTime(activity.occurredAt));
  const isSport = activity.activityType.category === "SPORT";

  return (
    <form action={updateActivityHistory} className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <input type="hidden" name="id" value={activity.id} />
      <input type="hidden" name="occurredAt" value={dateTime} />

      <div className="mb-3">
        <h3 className="text-base font-bold text-[var(--primary-text)]">Edit entry</h3>
        <p className="mt-1 text-sm text-[var(--secondary-text)]">Update the date, time, stats, and notes for this log.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)] sm:col-span-2">
          Activity name
          <input name="name" className="field" defaultValue={activity.name} required />
        </label>

        <DateTimePicker value={dateTime} onChange={setDateTime} label="Activity Date & Time" required />

        <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
          Duration
          <input name="durationMinutes" inputMode="decimal" className="field" placeholder="12 or 12:30" defaultValue={activity.durationMinutes ?? ""} />
        </label>

        <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
          Distance
          <input
            name="distance"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            className="field"
            defaultValue={activity.distance ?? ""}
          />
        </label>

        <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
          Quantity
          <input
            name="quantity"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            className="field"
            defaultValue={activity.quantity ?? ""}
          />
        </label>

        <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
          Calories
          <input name="calories" type="number" min="0" inputMode="numeric" className="field" defaultValue={activity.calories ?? ""} />
        </label>

        <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
          Intensity
          <select name="intensity" className="field" defaultValue={activity.intensity ?? ""}>
            <option value="">Not set</option>
            <option value="Easy">Easy</option>
            <option value="Moderate">Moderate</option>
            <option value="Hard">Hard</option>
            <option value="Max effort">Max effort</option>
          </select>
        </label>

        {isSport ? (
          <>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Points
              <input name="sportPoints" type="number" min="0" inputMode="numeric" className="field" defaultValue={activity.sportPoints ?? ""} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Assists
              <input name="sportAssists" type="number" min="0" inputMode="numeric" className="field" defaultValue={activity.sportAssists ?? ""} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Goals
              <input name="sportGoals" type="number" min="0" inputMode="numeric" className="field" defaultValue={activity.sportGoals ?? ""} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Points for
              <input name="sportScoreFor" type="number" min="0" inputMode="numeric" className="field" defaultValue={activity.sportScoreFor ?? ""} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Points against
              <input
                name="sportScoreAgainst"
                type="number"
                min="0"
                inputMode="numeric"
                className="field"
                defaultValue={activity.sportScoreAgainst ?? ""}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Opponent
              <input name="sportOpponent" className="field" defaultValue={activity.sportOpponent ?? ""} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Location
              <input name="sportLocation" className="field" defaultValue={activity.sportLocation ?? ""} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Result
              <input name="sportResult" className="field" defaultValue={activity.sportResult ?? ""} />
            </label>
          </>
        ) : null}

        <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)] sm:col-span-2">
          Notes
          <textarea name="notes" className="field min-h-24" defaultValue={activity.notes ?? ""} />
        </label>

        <div className="sm:col-span-2">
          <button type="submit" className="primary-button">
            Save entry
          </button>
        </div>
      </div>
    </form>
  );
}

function toLocalDateTime(value: Date) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
