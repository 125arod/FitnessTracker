"use client";

import { completeWorkoutSession, saveWorkoutSession, startWorkoutSession } from "@/lib/actions";
import { DateTimePicker } from "@/components/date-time-picker";
import { useCallback, useEffect, useRef, useState } from "react";

type SetStatus = "passed" | "failed";

type SessionSet = {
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
};

type SessionExercise = {
  id: string;
  name: string;
  targetMuscleGroup: string | null;
  plannedReps?: number | null;
  intensity: number | null;
  completedAt: Date | null;
  notes: string | null;
  sets: SessionSet[];
};

type Session = {
  id: string;
  name: string;
  status: string;
  startedAt: Date;
  notes: string | null;
  exercises: SessionExercise[];
};

export function SessionLogger({
  session,
  initialEditing = false,
  planningOnly = false,
}: {
  session: Session;
  initialEditing?: boolean;
  planningOnly?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const payloadRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"action" | "editor">(initialEditing || planningOnly ? "editor" : "action");
  const [sessionName, setSessionName] = useState(session.name);
  const [startedAt, setStartedAt] = useState(() => toLocalDateTime(session.startedAt));
  const [durationMinutes, setDurationMinutes] = useState("");
  const [calories, setCalories] = useState("");
  const [sessionNotes, setSessionNotes] = useState(session.notes ?? "");
  const [exercises, setExercises] = useState<SessionExercise[]>(
    session.exercises.map((exercise) => ({ ...exercise, plannedReps: exercise.sets[0]?.targetReps ?? null })),
  );
  const [selectedExerciseId, setSelectedExerciseId] = useState("");
  const [setStatus, setSetStatus] = useState<Record<string, SetStatus>>(() => initialSetStatus(session));
  const [setFlash, setSetFlash] = useState<Record<string, number>>({});
  const [autosaveState, setAutosaveState] = useState<"saved" | "saving" | "dirty">("saved");
  const [changeVersion, setChangeVersion] = useState(0);

  const allExercisesComplete = exercises.length > 0 && exercises.every((exercise) => exercise.completedAt);

  function markDirty() {
    setAutosaveState("dirty");
    setChangeVersion((version) => version + 1);
  }

  function updateExercise(exerciseId: string, updater: (exercise: SessionExercise) => SessionExercise) {
    setExercises((items) => items.map((exercise) => (exercise.id === exerciseId ? updater(exercise) : exercise)));
    markDirty();
  }

  function updateSet(exerciseId: string, setId: string, updater: (set: SessionSet) => SessionSet) {
    updateExercise(exerciseId, (exercise) => ({
      ...exercise,
      completedAt: null,
      sets: exercise.sets.map((set) => (set.id === setId ? updater(set) : set)),
    }));
  }

  function chooseSetStatus(exerciseId: string, setId: string, status: SetStatus) {
    setSetStatus((items) => ({ ...items, [setId]: status }));
    setSetFlash((items) => ({ ...items, [setId]: Date.now() }));
    updateSet(exerciseId, setId, (set) => ({
      ...set,
      actualReps: status === "passed" ? set.targetReps : set.actualReps,
      actualWeight: status === "passed" ? set.targetWeight : set.actualWeight,
      failureReached: status === "failed",
      expectedRepsHit: status === "passed",
    }));
  }

  const buildPayload = useCallback(() => {
    return {
      sessionId: session.id,
      name: sessionName,
      startedAt,
      notes: sessionNotes,
      durationMinutes,
      calories,
      liftRating: null,
      exercises: exercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        targetMuscleGroup: exercise.targetMuscleGroup ?? "",
        intensity: exercise.intensity,
        completedAt: exercise.completedAt ? new Date(exercise.completedAt).toISOString() : null,
        notes: exercise.notes ?? "",
        sets: exercise.sets.map((set) => ({
          id: set.id,
          targetReps: set.targetReps,
          targetWeight: set.targetWeight,
          orderIndex: set.orderIndex,
          actualReps: setStatus[set.id] === "passed" ? set.targetReps : set.actualReps,
          actualWeight: setStatus[set.id] === "passed" ? set.targetWeight : set.actualWeight,
          quantity: set.quantity ?? 1,
          setRating: null,
          failureReached: setStatus[set.id] === "failed",
          notes: set.notes ?? "",
        })),
      })),
    };
  }, [calories, durationMinutes, exercises, session.id, sessionName, sessionNotes, setStatus, startedAt]);

  function preparePayload() {
    const payload = buildPayload();

    if (payloadRef.current) {
      payloadRef.current.value = JSON.stringify(payload);
    }

    localStorage.setItem(draftKey(session.id), JSON.stringify(payload));
  }

  function completeExercise(exerciseId: string) {
    updateExercise(exerciseId, (exercise) => ({ ...exercise, completedAt: new Date() }));
    setSelectedExerciseId("");
  }

  function clearExerciseEntry(exerciseId: string) {
    const exercise = exercises.find((item) => item.id === exerciseId);
    if (!exercise) {
      return;
    }

    setSetStatus((items) => {
      const next = { ...items };
      for (const set of exercise.sets) {
        delete next[set.id];
      }
      return next;
    });
    updateExercise(exerciseId, (item) => ({
      ...item,
      intensity: null,
      completedAt: null,
      sets: item.sets.map((set) => ({
        ...set,
        actualReps: null,
        actualWeight: null,
        failureReached: false,
        expectedRepsHit: null,
        notes: "",
      })),
    }));
  }

  function resizeExerciseSets(exerciseId: string, value: string) {
    const count = value.trim() === "" ? 0 : Math.max(1, Math.min(20, Number(value) || 1));
    updateExercise(exerciseId, (exercise) => {
      if (exercise.sets.length === count) {
        return exercise;
      }

      const plannedReps = exercise.plannedReps ?? null;
      const nextSets =
        exercise.sets.length > count
          ? exercise.sets.slice(0, count)
          : [
              ...exercise.sets,
              ...Array.from({ length: count - exercise.sets.length }, (_, offset) =>
                newDraftSet(exercise.sets.length + offset, plannedReps),
              ),
            ];

      return {
        ...exercise,
        completedAt: null,
        sets: nextSets.map((set, index) => ({ ...set, orderIndex: index })),
      };
    });
  }

  function ensureExerciseHasSet(exerciseId: string) {
    updateExercise(exerciseId, (exercise) =>
      exercise.sets.length === 0 ? { ...exercise, sets: [newDraftSet(0, exercise.plannedReps ?? null)] } : exercise,
    );
  }

  function updatePlannedReps(exerciseId: string, value: string) {
    const targetReps = numberFromString(value);
    updateExercise(exerciseId, (exercise) => ({
      ...exercise,
      plannedReps: targetReps,
      completedAt: null,
      sets: exercise.sets.map((set) => ({ ...set, targetReps })),
    }));
  }

  function removeSet(exerciseId: string, setId: string) {
    setSetStatus((items) => {
      const next = { ...items };
      delete next[setId];
      return next;
    });
    updateExercise(exerciseId, (exercise) => ({
      ...exercise,
      completedAt: null,
      sets: exercise.sets.filter((set) => set.id !== setId).map((set, index) => ({ ...set, orderIndex: index })),
    }));
  }

  function addSet(exerciseId: string) {
    updateExercise(exerciseId, (exercise) => ({
      ...exercise,
      completedAt: null,
      sets: [...exercise.sets, newDraftSet(exercise.sets.length, exercise.plannedReps ?? null)],
    }));
  }

  function addExercise() {
    const exercise = newDraftExercise(exercises.length);
    setExercises((items) => [...items, exercise]);
    setSelectedExerciseId(exercise.id);
    markDirty();
  }

  function removeExercise(exerciseId: string) {
    setExercises((items) => items.filter((exercise) => exercise.id !== exerciseId));
    setSelectedExerciseId((current) => (current === exerciseId ? "" : current));
    markDirty();
  }

  useEffect(() => {
    const draft = localStorage.getItem(draftKey(session.id));
    if (!draft) {
      return;
    }

    async function restoreDraft() {
      try {
        setAutosaveState("saving");
        await fetch(`/api/workout-sessions/${session.id}/autosave`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: draft,
        });
        localStorage.removeItem(draftKey(session.id));
        setAutosaveState("saved");
        window.location.reload();
      } catch {
        setAutosaveState("dirty");
      }
    }

    void restoreDraft();
  }, [session.id]);

  useEffect(() => {
    if (changeVersion === 0) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const payload = buildPayload();
      localStorage.setItem(draftKey(session.id), JSON.stringify(payload));

      try {
        setAutosaveState("saving");
        const response = await fetch(`/api/workout-sessions/${session.id}/autosave`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Autosave failed");
        }

        localStorage.removeItem(draftKey(session.id));
        setAutosaveState("saved");
      } catch {
        if (!controller.signal.aborted) {
          setAutosaveState("dirty");
        }
      }
    }, 800);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [buildPayload, changeVersion, session.id]);

  return (
    <form ref={formRef} action={saveWorkoutSession} onSubmit={preparePayload} className="space-y-4">
      <input ref={payloadRef} type="hidden" name="session" />
      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-[var(--accent-secondary)]">
              {planningOnly ? "Pending workout plan" : "Workout in progress"}
            </p>
            {planningOnly ? (
              <label className="mt-1 grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                Workout name
                <input
                  value={sessionName}
                  onChange={(event) => {
                    setSessionName(event.target.value);
                    markDirty();
                  }}
                  className="field"
                  placeholder="Workout name"
                />
              </label>
            ) : (
              <h2 className="mt-1 text-xl font-bold text-[var(--primary-text)]">{sessionName}</h2>
            )}
            <p className="mt-1 text-sm text-[var(--secondary-text)]">
              {autosaveState === "saving" ? "Saving..." : autosaveState === "dirty" ? "Unsaved changes" : "Saved"}
            </p>
          </div>
          {planningOnly ? null : (
            <button type="button" className="secondary-button" onClick={() => setMode(mode === "action" ? "editor" : "action")}>
              {mode === "action" ? "Edit planned lifts" : "Back to action mode"}
            </button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <DateTimePicker
            value={startedAt}
            onChange={(value) => {
              setStartedAt(value);
              markDirty();
            }}
            label="Workout Date & Time"
            required
          />
          <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
            Duration
            <input
              value={durationMinutes}
              onChange={(event) => {
                setDurationMinutes(event.target.value);
                markDirty();
              }}
              className="field"
              inputMode="decimal"
              placeholder="12 or 12:30"
            />
          </label>
          <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
            Calories optional
            <input
              value={calories}
              onChange={(event) => {
                setCalories(event.target.value);
                markDirty();
              }}
              className="field"
              inputMode="numeric"
              placeholder="Optional"
            />
          </label>
          <input
            value={sessionNotes}
            onChange={(event) => {
              setSessionNotes(event.target.value);
              markDirty();
            }}
            className="field sm:col-span-3"
            placeholder="Session notes"
          />
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {exercises.map((exercise, exerciseIndex) => {
        const isSelected = selectedExerciseId === exercise.id;

        return (
          <section
            key={exercise.id}
            className={`rounded-xl border bg-[var(--surface)] p-4 ${
              exercise.completedAt ? "border-[var(--accent)]" : isSelected ? "border-[var(--accent-secondary)]" : "border-[var(--border)]"
            } ${isSelected ? "md:col-span-2 xl:col-span-3" : ""}`}
          >
            <button
              type="button"
              onClick={() => setSelectedExerciseId(isSelected ? "" : exercise.id)}
              className="min-h-12 w-full text-left"
            >
              <span className="flex items-start justify-between gap-3">
                <span>
                  <span className="block text-lg font-bold text-[var(--primary-text)]">{exercise.name || `Exercise ${exerciseIndex + 1}`}</span>
                  <span className="mt-1 block text-sm text-[var(--secondary-text)]">
                    {exercise.sets.length} sets
                    {exercise.targetMuscleGroup ? ` - ${exercise.targetMuscleGroup}` : ""}
                  </span>
                </span>
                <span className="rounded-md border border-[var(--border)] bg-[var(--elevated-surface)] px-2 py-1 text-xs font-bold text-[var(--accent-secondary)]">
                  {exercise.completedAt ? "Complete" : isSelected ? "Open" : "Select"}
                </span>
              </span>
            </button>
            {planningOnly ? (
              <div className="mt-3 flex justify-end">
                <button type="button" className="set-delete-button" title="Remove exercise" onClick={() => removeExercise(exercise.id)}>
                  X
                </button>
              </div>
            ) : null}

            {isSelected ? (
              <div className="mt-3 space-y-3">
                {mode === "editor" ? (
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="grid gap-1 text-sm font-medium text-zinc-700">
                        Exercise name
                        <input
                          value={exercise.name}
                          onChange={(event) => updateExercise(exercise.id, (item) => ({ ...item, name: event.target.value, completedAt: null }))}
                          className="field"
                          placeholder="Exercise name"
                        />
                      </label>
                      <label className="grid gap-1 text-sm font-medium text-zinc-700">
                        Target muscle group
                        <input
                          value={exercise.targetMuscleGroup ?? ""}
                          onChange={(event) =>
                            updateExercise(exercise.id, (item) => ({ ...item, targetMuscleGroup: event.target.value, completedAt: null }))
                          }
                          className="field"
                          placeholder="Chest, legs, back"
                        />
                      </label>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                        Planned sets
                        <input
                          value={exercise.sets.length || ""}
                          onChange={(event) => resizeExerciseSets(exercise.id, event.target.value)}
                          onBlur={() => ensureExerciseHasSet(exercise.id)}
                          className="field"
                          inputMode="numeric"
                        />
                      </label>
                      <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)]">
                        Planned reps
                        <input
                          value={exercise.plannedReps ?? ""}
                          onChange={(event) => updatePlannedReps(exercise.id, event.target.value)}
                          className="field"
                          inputMode="numeric"
                          placeholder="Expected reps"
                        />
                      </label>
                    </div>
                  </div>
                ) : null}

                <label className="grid gap-1 text-sm font-medium text-[var(--secondary-text)] sm:max-w-56">
                  Exercise intensity
                  <input
                    value={exercise.intensity ?? ""}
                    onChange={(event) =>
                      updateExercise(exercise.id, (item) => ({ ...item, intensity: numberFromString(event.target.value), completedAt: null }))
                    }
                    className="field"
                    inputMode="numeric"
                    placeholder="1-10"
                  />
                </label>

                {exercise.notes ? <p className="text-sm text-[var(--secondary-text)]">{exercise.notes}</p> : null}

                <div className="space-y-2">
                  {exercise.sets.map((set) => (
                    <div
                      key={set.id}
                      className={`rounded-md p-3 transition-colors duration-300 ${
                        setStatus[set.id] === "passed"
                          ? "set-hit-selected"
                          : setStatus[set.id] === "failed"
                            ? "set-miss-selected"
                            : "border border-[var(--border)] bg-[var(--elevated-surface)]"
                      }`}
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className="set-meta text-xs text-[var(--secondary-text)]">
                          Set {set.orderIndex + 1}
                          <div className="set-target text-sm font-semibold text-[var(--primary-text)]">
                            {set.targetReps ?? "-"} reps {set.targetWeight ? `@ ${set.targetWeight}` : ""}
                          </div>
                        </div>
                        <span className="rounded-md bg-black/15 px-2 py-1 text-xs font-bold text-[var(--accent-secondary)]">
                          {setStatus[set.id] === "passed" ? "PASSED" : setStatus[set.id] === "failed" ? "FAILED" : "READY"}
                        </span>
                      </div>

                      {mode === "editor" ? (
                        <div className="space-y-2">
                          <div className="grid gap-2 sm:grid-cols-[110px_1fr]">
                            <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                              <p className="text-[11px] font-bold uppercase text-[var(--muted-text)]">Expected</p>
                              <p className="text-sm font-bold text-[var(--primary-text)]">{set.targetReps ?? "Not set"} reps</p>
                            </div>
                          <input
                            value={set.targetWeight ?? ""}
                            onChange={(event) =>
                              updateSet(exercise.id, set.id, (item) => ({ ...item, targetWeight: numberFromString(event.target.value) }))
                            }
                            className="field"
                            inputMode="decimal"
                            placeholder="Target weight"
                          />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button type="button" className="secondary-button" onClick={() => removeSet(exercise.id, set.id)}>
                              Remove row
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <button
                              key={`passed-${set.id}-${setFlash[set.id] ?? 0}`}
                              type="button"
                              onClick={() => chooseSetStatus(exercise.id, set.id, "passed")}
                              className={`choice-button ${setStatus[set.id] === "passed" ? "hit-selected" : ""}`}
                            >
                              Passed
                            </button>
                            <button
                              key={`failed-${set.id}-${setFlash[set.id] ?? 0}`}
                              type="button"
                              onClick={() => chooseSetStatus(exercise.id, set.id, "failed")}
                              className={`choice-button ${setStatus[set.id] === "failed" ? "miss-selected" : ""}`}
                            >
                              Failed
                            </button>
                          </div>
                          {setStatus[set.id] === "passed" ? (
                            <div className="mt-2 grid gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-2">
                              <ResultPreview label="Actual reps" value={set.targetReps?.toString() ?? "Not set"} />
                              <ResultPreview label="Actual weight" value={set.targetWeight !== null ? `${set.targetWeight}` : "Not set"} />
                            </div>
                          ) : null}
                          {setStatus[set.id] === "failed" ? (
                            <div className="mt-2 grid gap-2 sm:grid-cols-3">
                              <input
                                value={set.actualReps ?? ""}
                                onChange={(event) =>
                                  updateSet(exercise.id, set.id, (item) => ({ ...item, actualReps: numberFromString(event.target.value) }))
                                }
                                className="field"
                                inputMode="numeric"
                                placeholder="Actual reps"
                              />
                              <input
                                value={set.actualWeight ?? ""}
                                onChange={(event) =>
                                  updateSet(exercise.id, set.id, (item) => ({ ...item, actualWeight: numberFromString(event.target.value) }))
                                }
                                className="field"
                                inputMode="decimal"
                                placeholder="Actual weight"
                              />
                              <input
                                value={set.notes ?? ""}
                                onChange={(event) => updateSet(exercise.id, set.id, (item) => ({ ...item, notes: event.target.value }))}
                                className="field"
                                placeholder="Set notes"
                              />
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  {mode === "editor" ? (
                    <button type="button" className="secondary-button" onClick={() => addSet(exercise.id)}>
                      Add set
                    </button>
                  ) : (
                    <button type="button" className="primary-button" onClick={() => completeExercise(exercise.id)}>
                      Complete Exercise
                    </button>
                  )}
                  <button type="submit" className="secondary-button">
                    Save Exercise
                  </button>
                  {planningOnly ? null : (
                    <button type="button" className="secondary-button" onClick={() => clearExerciseEntry(exercise.id)}>
                      Clear Entry
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </section>
        );
      })}
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap gap-2">
          {mode === "editor" ? (
            planningOnly ? (
              <>
                <input type="hidden" name="id" value={session.id} />
                <button type="button" className="secondary-button" onClick={addExercise}>
                  Add exercise
                </button>
                <button type="submit" className="secondary-button">
                  Save plan
                </button>
                <button type="submit" formAction={startWorkoutSession} className="primary-button">
                  Start workout
                </button>
              </>
            ) : (
              <button type="button" className="primary-button" onClick={() => setMode("action")}>
                Back to action mode
              </button>
            )
          ) : (
            <>
              <button type="submit" className="secondary-button">
                Save workout
              </button>
              <button
                type="submit"
                formAction={completeWorkoutSession}
                className="primary-button disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!allExercisesComplete}
                title={allExercisesComplete ? "Complete workout" : "Complete each exercise first"}
              >
                Complete workout
              </button>
            </>
          )}
        </div>
      </div>
    </form>
  );
}

function ResultPreview({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase text-[var(--muted-text)]">{label}</p>
      <p className="text-sm font-bold text-[var(--primary-text)]">{value}</p>
    </div>
  );
}

function toLocalDateTime(value: Date) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function initialSetStatus(session: Session) {
  const statuses: Record<string, SetStatus> = {};

  for (const exercise of session.exercises) {
    for (const set of exercise.sets) {
      if (set.failureReached) {
        statuses[set.id] = "failed";
      } else if (set.expectedRepsHit === true) {
        statuses[set.id] = "passed";
      } else if (set.actualReps !== null && set.targetReps !== null && set.actualReps >= set.targetReps) {
        statuses[set.id] = "passed";
      } else if (set.actualReps !== null || set.actualWeight !== null) {
        statuses[set.id] = "passed";
      }
    }
  }

  return statuses;
}

function draftKey(sessionId: string) {
  return `fitness-tracker:workout-draft:${sessionId}`;
}

function newDraftSet(orderIndex: number, targetReps: number | null): SessionSet {
  return {
    id: `new:${crypto.randomUUID()}`,
    orderIndex,
    targetReps,
    targetWeight: null,
    actualReps: null,
    actualWeight: null,
    quantity: 1,
    failureReached: false,
    expectedRepsHit: null,
    setRating: null,
    notes: "",
  };
}

function newDraftExercise(orderIndex: number): SessionExercise {
  return {
    id: `new:${crypto.randomUUID()}`,
    name: `Exercise ${orderIndex + 1}`,
    targetMuscleGroup: "",
    plannedReps: null,
    intensity: null,
    completedAt: null,
    notes: "",
    sets: [newDraftSet(0, null)],
  };
}

function numberFromString(value: string) {
  const trimmed = value.trim();

  if (trimmed === "") {
    return null;
  }

  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}
