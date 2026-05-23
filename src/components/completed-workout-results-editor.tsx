"use client";

import { useRef, useState } from "react";
import { updateCompletedWorkoutSession } from "@/lib/actions";
import { compactNumber, formatDateTime } from "@/lib/format";
import { DateTimePicker } from "@/components/date-time-picker";

type CompletedWorkoutResultsEditorProps = {
  session: {
    id: string;
    name: string;
    startedAt: Date;
    completedAt: Date | null;
    notes: string | null;
    activity: {
      name: string;
      occurredAt: Date;
      durationMinutes: number | null;
      calories: number | null;
      liftRating: number | null;
      intensity: string | null;
      totalWeight: number | null;
      notes: string | null;
    } | null;
    exercises: {
      id: string;
      name: string;
      sets: {
        id: string;
        orderIndex: number;
        targetReps: number | null;
        targetWeight: number | null;
        actualReps: number | null;
        actualWeight: number | null;
        quantity: number;
        failureReached: boolean;
        expectedRepsHit: boolean | null;
        setRating: number | null;
        notes: string | null;
      }[];
    }[];
  };
};

export function CompletedWorkoutResultsEditor({ session }: CompletedWorkoutResultsEditorProps) {
  const payloadRef = useRef<HTMLInputElement>(null);
  const [startDateTime, setStartDateTime] = useState(() => toLocalDateTime(session.activity?.occurredAt ?? session.startedAt));
  const [finishDateTime, setFinishDateTime] = useState(() => toLocalDateTime(session.completedAt ?? new Date()));
  const [exercises, setExercises] = useState(session.exercises);
  const [setStatus, setSetStatus] = useState<Record<string, "passed" | "failed">>(() => initialSetStatus(session.exercises));
  const [setRatings, setSetRatings] = useState<Record<string, string>>({});

  function chooseSetStatus(setId: string, status: "passed" | "failed") {
    setSetStatus((items) => ({ ...items, [setId]: status }));
  }

  function updateExerciseName(exerciseId: string, value: string) {
    setExercises((items) => items.map((exercise) => (exercise.id === exerciseId ? { ...exercise, name: value } : exercise)));
  }

  function updateSetTarget(exerciseId: string, setId: string, key: "targetReps" | "targetWeight", value: string) {
    setExercises((items) =>
      items.map((exercise) =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              sets: exercise.sets.map((set) => (set.id === setId ? { ...set, [key]: stringNumberOrNull(value) } : set)),
            }
          : exercise,
      ),
    );
  }

  function preparePayload(event: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const payload = {
      sessionId: session.id,
      startedAt: startDateTime,
      durationMinutes: "",
      calories: numberOrNull(data.get("calories")),
      liftRating: numberOrNull(data.get("liftRating")),
      notes: String(data.get("notes") ?? ""),
      exercises: exercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        sets: exercise.sets.map((set) => {
          const status = setStatus[set.id];
          const targetReps = set.targetReps;
          const targetWeight = set.targetWeight;
          return {
            id: set.id,
            targetReps,
            targetWeight,
            actualReps: status === "passed" ? targetReps ?? set.actualReps : numberOrNull(data.get(`reps:${exercise.id}:${set.id}`)),
            actualWeight: status === "passed" ? targetWeight ?? set.actualWeight : numberOrNull(data.get(`weight:${exercise.id}:${set.id}`)),
            quantity: numberOrNull(data.get(`quantity:${exercise.id}:${set.id}`)) ?? 1,
            setRating: numberOrNull(data.get(`rating:${exercise.id}:${set.id}`)),
            failureReached: status === "failed",
            notes: String(data.get(`notes:${exercise.id}:${set.id}`) ?? ""),
          };
        }),
      })),
    };

    if (payloadRef.current) {
      payloadRef.current.value = JSON.stringify(payload);
    }
  }

  return (
    <form action={updateCompletedWorkoutSession} onSubmit={preparePayload} className="space-y-3">
      <input ref={payloadRef} type="hidden" name="session" />
      <input type="hidden" name="sessionId" value={session.id} />
      <input type="hidden" name="occurredAt" value={startDateTime} />
      <input type="hidden" name="completedAt" value={finishDateTime} />

      <section className="rounded-lg border border-zinc-200 bg-zinc-950 p-4 text-white">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-zinc-300">
              Workout name
              <input name="name" className="field mt-1" defaultValue={session.activity?.name || session.name} required />
            </label>
            <p className="text-sm font-medium text-zinc-300">Completed {formatDateTime(session.completedAt ?? new Date())}</p>
            <h2 className="text-2xl font-bold">{compactNumber(session.activity?.totalWeight, " lb")}</h2>
            <p className="text-sm text-zinc-300">Total weight</p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            <DateTimePicker value={startDateTime} onChange={setStartDateTime} label="Start" required />
            <DateTimePicker value={finishDateTime} onChange={setFinishDateTime} label="Finish" required />
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Intensity
              <select name="intensity" className="field" defaultValue={session.activity?.intensity ?? ""}>
                <option value="">Not set</option>
                <option value="Easy">Easy</option>
                <option value="Moderate">Moderate</option>
                <option value="Hard">Hard</option>
                <option value="Max effort">Max effort</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Calories
              <input name="calories" className="field" inputMode="numeric" defaultValue={session.activity?.calories ?? ""} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
              Lift rating
              <select name="liftRating" className="field" defaultValue={session.activity?.liftRating ?? ""}>
                <option value="">Not set</option>
                <option value="1">1 - failed target</option>
                <option value="2">2 - heavy, pushing</option>
                <option value="3">3 - good work/form</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      {exercises.map((exercise) => (
        <section key={exercise.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <input
            value={exercise.name}
            onChange={(event) => updateExerciseName(exercise.id, event.target.value)}
            className="field mb-3 text-base font-semibold"
            placeholder="Exercise name"
          />
          <div className="space-y-2">
            {exercise.sets.map((set) => {
              const status = setStatus[set.id];
              return (
                <div key={set.id} className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-[var(--accent-secondary)]">Set {set.orderIndex + 1}</p>
                      <p className="text-sm text-[var(--secondary-text)]">
                        Target: {set.targetReps ?? "Not set"} reps {set.targetWeight ? `@ ${set.targetWeight}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <input
                      value={set.targetReps ?? ""}
                      onChange={(event) => updateSetTarget(exercise.id, set.id, "targetReps", event.target.value)}
                      className="field"
                      inputMode="numeric"
                      placeholder="Target reps"
                    />
                    <input
                      value={set.targetWeight ?? ""}
                      onChange={(event) => updateSetTarget(exercise.id, set.id, "targetWeight", event.target.value)}
                      className="field"
                      inputMode="decimal"
                      placeholder="Target weight"
                    />
                    <button
                      type="button"
                      onClick={() => chooseSetStatus(set.id, "passed")}
                      className={`choice-button ${status === "passed" ? (setRatings[set.id] ?? set.setRating?.toString()) === "2" ? "hit-warning" : "hit-selected" : ""}`}
                    >
                      Passed
                    </button>
                    <button
                      type="button"
                      onClick={() => chooseSetStatus(set.id, "failed")}
                      className={`choice-button ${status === "failed" ? "miss-selected" : ""}`}
                    >
                      Failed
                    </button>
                  </div>

                  <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <input
                      name={`quantity:${exercise.id}:${set.id}`}
                      className="field"
                      inputMode="numeric"
                      placeholder="Qty"
                      defaultValue={set.quantity ?? 1}
                    />
                    <select
                      name={`rating:${exercise.id}:${set.id}`}
                      className="field"
                      defaultValue={set.setRating ?? ""}
                      onChange={(event) => setSetRatings((items) => ({ ...items, [set.id]: event.target.value }))}
                    >
                      <option value="">Set rating</option>
                      <option value="1">1 - failed target</option>
                      <option value="2">2 - heavy, pushing</option>
                      <option value="3">3 - good work/form</option>
                    </select>
                    {status === "failed" ? (
                      <>
                        <input
                          name={`reps:${exercise.id}:${set.id}`}
                          className="field"
                          inputMode="numeric"
                          placeholder="Actual reps"
                          defaultValue={set.actualReps ?? ""}
                        />
                        <input
                          name={`weight:${exercise.id}:${set.id}`}
                          className="field"
                          inputMode="decimal"
                          placeholder="Actual weight"
                          defaultValue={set.actualWeight ?? ""}
                        />
                      </>
                    ) : status === "passed" ? (
                      <>
                        <div className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] px-3 py-2 text-sm text-[var(--primary-text)]">
                          {set.targetReps ?? "No target"} reps
                        </div>
                        <div className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] px-3 py-2 text-sm text-[var(--primary-text)]">
                          {set.targetWeight ?? "No target"} lb
                        </div>
                      </>
                    ) : null}
                  </div>
                  <input
                    name={`notes:${exercise.id}:${set.id}`}
                    className="field mt-2"
                    placeholder="Set notes"
                    defaultValue={set.notes ?? ""}
                  />
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        Notes
        <textarea name="notes" className="field min-h-24" defaultValue={session.activity?.notes ?? session.notes ?? ""} />
      </label>

      <button type="submit" className="primary-button">
        Save results
      </button>
    </form>
  );
}

function initialSetStatus(exercises: CompletedWorkoutResultsEditorProps["session"]["exercises"]) {
  const statuses: Record<string, "passed" | "failed"> = {};

  for (const exercise of exercises) {
    for (const set of exercise.sets) {
      if (set.failureReached || set.expectedRepsHit === false) {
        statuses[set.id] = "failed";
      } else if (set.expectedRepsHit === true || set.actualReps !== null || set.actualWeight !== null) {
        statuses[set.id] = "passed";
      }
    }
  }

  return statuses;
}

function toLocalDateTime(value: Date) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function numberOrNull(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function stringNumberOrNull(value: string) {
  const trimmed = value.trim();

  if (trimmed === "") {
    return null;
  }

  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}
