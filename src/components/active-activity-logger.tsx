"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { updateActiveActivity } from "@/lib/actions";
import { DateTimePicker } from "@/components/date-time-picker";

type ActiveActivity = {
  id: string;
  activityTypeId: string;
  name: string;
  occurredAt: Date;
  durationMinutes: number | null;
  distance: number | null;
  quantity: number | null;
  calories: number | null;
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
  passed: boolean | null;
  activityType: { name: string; category: string };
};

export function ActiveActivityLogger({ activity }: { activity: ActiveActivity }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [dateTime, setDateTime] = useState(() => toLocalDateTime(activity.occurredAt));
  const [saveState, setSaveState] = useState<"saved" | "saving" | "dirty">("saved");
  const [version, setVersion] = useState(0);

  const buildDraft = useCallback(
    (data: FormData) => ({
      activityTypeId: activity.activityTypeId,
      name: String(data.get("name") ?? ""),
      occurredAt: dateTime,
      durationMinutes: String(data.get("durationMinutes") ?? ""),
      distance: String(data.get("distance") ?? ""),
      quantity: String(data.get("quantity") ?? ""),
      calories: String(data.get("calories") ?? ""),
      intensity: String(data.get("intensity") ?? ""),
      sportOpponent: String(data.get("sportOpponent") ?? ""),
      sportLocation: String(data.get("sportLocation") ?? ""),
      sportResult: String(data.get("sportResult") ?? ""),
      sportPoints: String(data.get("sportPoints") ?? ""),
      sportGoals: String(data.get("sportGoals") ?? ""),
      sportAssists: String(data.get("sportAssists") ?? ""),
      sportScoreFor: String(data.get("sportScoreFor") ?? ""),
      sportScoreAgainst: String(data.get("sportScoreAgainst") ?? ""),
      passed: String(data.get("passed") ?? ""),
      notes: String(data.get("notes") ?? ""),
    }),
    [activity.activityTypeId, dateTime],
  );

  function markDirty() {
    setSaveState("dirty");
    setVersion((value) => value + 1);
  }

  useEffect(() => {
    const draft = localStorage.getItem(draftKey(activity.id));
    if (!draft) return;

    async function restoreDraft() {
      try {
        setSaveState("saving");
        await fetch(`/api/activities/${activity.id}/autosave`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: draft,
        });
        localStorage.removeItem(draftKey(activity.id));
        setSaveState("saved");
        window.location.reload();
      } catch {
        setSaveState("dirty");
      }
    }

    void restoreDraft();
  }, [activity.id]);

  useEffect(() => {
    if (version === 0 || !formRef.current) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const draft = buildDraft(new FormData(formRef.current!));
      localStorage.setItem(draftKey(activity.id), JSON.stringify(draft));

      try {
        setSaveState("saving");
        const response = await fetch(`/api/activities/${activity.id}/autosave`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Autosave failed");
        localStorage.removeItem(draftKey(activity.id));
        setSaveState("saved");
      } catch {
        if (!controller.signal.aborted) setSaveState("dirty");
      }
    }, 900);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [activity.id, buildDraft, version]);

  const isSport = activity.activityType.category === "SPORT";
  const isEndurance = activity.activityType.category === "ENDURANCE";

  return (
    <form ref={formRef} action={updateActiveActivity} onChange={markDirty} onInput={markDirty} className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <input type="hidden" name="id" value={activity.id} />
      <input type="hidden" name="activityTypeId" value={activity.activityTypeId} />
      <input type="hidden" name="occurredAt" value={dateTime} />

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-[var(--accent-secondary)]">Active {activity.activityType.name}</p>
          <p className="mt-1 text-xs font-semibold text-[var(--secondary-text)]">
            {saveState === "saving" ? "Saving..." : saveState === "dirty" ? "Unsaved changes" : "Saved"}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <input name="name" className="field" defaultValue={activity.name} required />
        <DateTimePicker
          value={dateTime}
          onChange={(value) => {
            setDateTime(value);
            markDirty();
          }}
          label="Start Date & Time"
          required
        />
        <input name="durationMinutes" inputMode="decimal" className="field" placeholder="Actual duration" defaultValue={activity.durationMinutes ?? ""} />
        <input name="calories" inputMode="numeric" className="field" placeholder="Calories optional" defaultValue={activity.calories ?? ""} />
      </div>

      {isSport ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <select name="intensity" className="field" defaultValue={activity.intensity ?? ""}>
            <option value="">Intensity</option>
            <option value="Easy">Easy</option>
            <option value="Moderate">Moderate</option>
            <option value="Hard">Hard</option>
            <option value="Max effort">Max effort</option>
          </select>
          <input name="sportGoals" inputMode="numeric" className="field" placeholder="Goals" defaultValue={activity.sportGoals ?? ""} />
          <input name="sportAssists" inputMode="numeric" className="field" placeholder="Assists" defaultValue={activity.sportAssists ?? ""} />
          <input name="sportPoints" inputMode="numeric" className="field" placeholder="Points" defaultValue={activity.sportPoints ?? ""} />
          <input name="sportOpponent" className="field" placeholder="Opponent" defaultValue={activity.sportOpponent ?? ""} />
          <input name="sportResult" className="field" placeholder="Result" defaultValue={activity.sportResult ?? ""} />
        </div>
      ) : null}

      {isEndurance ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="distance" inputMode="decimal" className="field" placeholder="Actual distance" defaultValue={activity.distance ?? ""} />
          <select name="intensity" className="field" defaultValue={activity.intensity ?? ""}>
            <option value="">Actual intensity</option>
            <option value="Easy">Easy</option>
            <option value="Moderate">Moderate</option>
            <option value="Hard">Hard</option>
            <option value="Max effort">Max effort</option>
          </select>
          <select name="passed" className="field" defaultValue={activity.passed === null ? "" : String(activity.passed)}>
            <option value="">Passed / Failed</option>
            <option value="true">Passed</option>
            <option value="false">Failed</option>
          </select>
        </div>
      ) : null}

      <textarea name="notes" className="field min-h-24" placeholder="Notes" defaultValue={activity.notes ?? ""} />

      <div className="flex flex-wrap gap-3">
        <button type="submit" name="activityAction" value="save" className="secondary-button">
          Save Progress
        </button>
        <button type="submit" name="activityAction" value="complete" className="primary-button">
          Complete Activity
        </button>
      </div>
    </form>
  );
}

function toLocalDateTime(value: Date) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function draftKey(activityId: string) {
  return `fitness-tracker:activity-draft:${activityId}`;
}
